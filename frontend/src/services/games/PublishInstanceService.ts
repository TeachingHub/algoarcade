import { db } from "@/firebase/config";
import { serverTimestamp, collection, doc, getDoc, query, orderBy, limit, getDocs, increment, updateDoc, where, runTransaction, startAfter, writeBatch, type QueryDocumentSnapshot, type QueryConstraint, type WriteBatch } from "firebase/firestore";
import type { PublicationMetadata, PublishedGameType, PublishedInstance, PublishedInstancesSort, PublishedInstancesCreator } from "@/types/publishedInstance";


export type PublishedInstancesCursor = QueryDocumentSnapshot;

export interface PublishedInstancePage {
    instances: PublishedInstance[];
    lastDocument: PublishedInstancesCursor | null;
    hasMore: boolean;
}

const PUBLISHED_INSTANCES_PAGE_SIZE = 9;

export async function createPublishedInstance(
    encodedData: string,
    gameType: PublishedGameType,
    metadata: PublicationMetadata
): Promise<string> {
    try {
        const publicationRef = doc(collection(db, "published_instances"));
        const batch = writeBatch(db);
        batch.set(
            publicationRef,
            {
                data: encodedData,
                createdAt: serverTimestamp(),
                creatorId: metadata.creatorId,
                creatorName: metadata.creatorName,
                title: metadata.title.trim(),
                titleLower: metadata.title.trim().toLowerCase(),
                gameType,
                likes: [],
                likeCount: 0,
                playCount: 0,
            }
        );
        addCreatorToBatch(batch, metadata);

        await batch.commit();

        return publicationRef.id;
    } catch (error) {
        console.error("Error creating published instance:", error);
        throw new Error("Failed to publish instance");
    }
}

function addCreatorToBatch(batch: WriteBatch, metadata: PublicationMetadata): void {
    const creatorRef = doc(db, "published_instances_creators", metadata.creatorId);

    batch.set(
        creatorRef,
        {
            creatorId: metadata.creatorId,
            creatorName: metadata.creatorName,
            publicationCount: increment(1),
            updatedAt: serverTimestamp()
        },
        { merge: true}
    );
}

export async function deletePublishedInstance(publicationId: string): Promise<void> {
    const instanceRef = doc(db, "published_instances", publicationId);

    try {
        await runTransaction(db, async (transaction) => {
            const instanceSnapshot = await transaction.get(instanceRef);

            if (!instanceSnapshot.exists()) {
                throw new Error("Published instance not found");
            }

            const creatorId = instanceSnapshot.data().creatorId;
            if (typeof creatorId !== "string") {
                throw new Error("Published instance has no valid creator");
            }

            const creatorRef = doc(db, "published_instances_creators", creatorId);
            const creatorSnapshot = await transaction.get(creatorRef);

            if (creatorSnapshot.exists()) {
                const publicationCount = creatorSnapshot.data().publicationCount;

                if (typeof publicationCount !== "number"  || publicationCount < 1) {
                    throw new Error("Creator publication count is invalid");
                }

                if (publicationCount === 1) {
                    transaction.delete(creatorRef);
                } else {
                    transaction.update(creatorRef, {
                        publicationCount: publicationCount - 1,
                        updatedAt: serverTimestamp(),
                    });
                }
            }

            transaction.delete(instanceRef);
        });
    } catch (error) {
        console.error("Error deleting published instance: ", error);
        throw new Error("Failed to delete published instance");
    }
}

export async function getPublishedInstance(
    publicationId: string
): Promise<PublishedInstance | null> {
    try {
        const documentRef = doc(db, "published_instances", publicationId);

        const snapshot = await getDoc(documentRef);

        if (!snapshot.exists()) {return null;}

        return {
            id: snapshot.id,
            ...snapshot.data(),
        } as PublishedInstance;
    } catch (error) {
        console.error("Error fetching published instance:", error);
        throw new Error("Failed to load published instance");
    }
}

export async function getDecodedPublishedInstance<T>(
    publicationId: string,
    decode: (encodedData: string) => T
): Promise<T | null> {
    try {
        const documentRef = doc(db, "published_instances", publicationId);

        const snapshot = await getDoc(documentRef);

        if (!snapshot.exists()) return null;

        const documentData = snapshot.data();

        if (typeof documentData.data !== "string") return null;

        return decode(documentData.data);
    } catch (error) {
        console.error("Error fetching published instance:", error);
        throw new Error("Failed to load published instance");
    }
}

export async function getPublishedInstances(
    sortBy: PublishedInstancesSort = "newest",
    gameType: PublishedGameType | "all" = "all",
    userId?: string | null,
    creatorId?: string | null,
    titlePrefix?: string | null,
    cursor?: PublishedInstancesCursor | null,
): Promise<PublishedInstancePage> {
    try {
        const sortField = {
            newest: "createdAt",
            mostPlayed: "playCount",
            mostLiked: "likeCount"
        }[sortBy];

        const constraints: QueryConstraint[] = [];
        if (gameType !== "all") {
            constraints.push(where("gameType", "==", gameType));
        }
        
        if (titlePrefix) {
            const normalizedPrefix = titlePrefix = titlePrefix.trim().toLowerCase();
            constraints.push(where("titleLower", ">=", normalizedPrefix));
            constraints.push(where("titleLower", "<=", `${normalizedPrefix}\uf8ff`));
            constraints.push(orderBy("titleLower", "asc"));
        } else {
            constraints.push(orderBy(sortField, "desc"));
        }

        if (cursor) {
            constraints.push(startAfter(cursor));
        }

        if (userId) {
            constraints.push(where("likes", "array-contains", userId));
        }

        if (creatorId) {
            constraints.push(where("creatorId", "==", creatorId));
        }

        constraints.push(limit(PUBLISHED_INSTANCES_PAGE_SIZE + 1));

        const snapshot = await getDocs(query(
            collection(db, "published_instances"),
            ...constraints)
        );

        const pageDocuments = snapshot.docs.slice(0, PUBLISHED_INSTANCES_PAGE_SIZE);

        return {
            instances: pageDocuments.map((document) => ({
                id: document.id,
                ...document.data(),
            })) as PublishedInstance[],
            lastDocument: pageDocuments[pageDocuments.length - 1] ?? null,
            hasMore: snapshot.docs.length > PUBLISHED_INSTANCES_PAGE_SIZE
        };
    } catch (error) {
        console.error("Error fetching published instances:", error);
        throw new Error("Failed to fetch published instances");
    }
}

export async function getPublishedInstancesCreators(): Promise<PublishedInstancesCreator[]> {
    try {
        const snapshot = await getDocs(
            query(
                collection(db, "published_instances_creators"),
                orderBy("creatorName", "asc")
            )
        );

        return snapshot.docs.map((document) => {
            const creatorName = document.get("creatorName");
            
            if (typeof creatorName !== "string") {
                throw new Error(`Invalid creator document: ${document.id}`);
            }

            return {
                creatorId: document.id,
                creatorName
            };
        });
    } catch (error) {
        console.error("Error fetching published instances creators", error);
        throw new Error("Failed to fetch published instances creators");
    }
}

export async function getPublishedInstancesByCreator(
    creatorId: string
): Promise<PublishedInstance[]> {
    try {
        const publishedQuery = query(
            collection(db, "published_instances"),
            where("creatorId", "==", creatorId),
            orderBy("createdAt", "desc")
        );

        const snapshot = await getDocs(publishedQuery);

        return snapshot.docs.map((document) => ({
            id: document.id,
            ...document.data(),
        })) as PublishedInstance[];
    } catch (error) {
        console.error("Error fetching creator publications:", error);
        throw new Error("Failed to fetch creator publications");
    }
}

export async function incrementPublishedPlayCount(publicationId: string): Promise<void> {
    await updateDoc(
        doc(db, "published_instances", publicationId),
        {playCount: increment(1),}
    );
}

export async function togglePublishedInstanceLike(publicationId: string, userId: string): Promise<boolean> {
    const publicationRef = doc(db, "published_instances", publicationId);

    const result = runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(publicationRef);

        if (!snapshot.exists()) {
            throw new Error("Published instance not found");
        }

        const likes = snapshot.data().likes as string[];
        const alreadyLiked = likes.includes(userId);
        const nextLikes = alreadyLiked
            ? likes.filter((likedUserId) => likedUserId !== userId)
            : [... likes, userId]

        transaction.update(publicationRef, {
            likes: nextLikes,
            likeCount: nextLikes.length
        });

        return !alreadyLiked;
    })

    return result;
}