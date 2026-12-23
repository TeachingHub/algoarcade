import { useEffect, useState, useRef, type FocusEvent } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/context/AuthContext";
import {
    getPublishedInstances,
    deletePublishedInstance,
    incrementPublishedPlayCount,
    getPublishedInstancesCreators,
    type PublishedInstancesCursor
} from "@/services/games/PublishInstanceService";
import type { PublishedGameType, PublishedInstance, PublishedInstancesSort, PublishedInstancesCreator } from "@/types/publishedInstance";


function getGamePath(gameType: PublishedInstance["gameType"]): string {
    return `/games/${gameType}`;
}

export function usePublishedInstances() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const [instances, setInstances] = useState<PublishedInstance[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [openingId, setOpeningId] = useState<string | null>(null);

    const [sortBy, setSortBy] = useState<PublishedInstancesSort>("newest");
    const [cursor, setCursor] = useState<PublishedInstancesCursor | null>(null);
    const [hasMore, setHasMore] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
    
    const [gameFilter, setGameFilter] = useState<PublishedGameType | "all">("all");
    const [likedFilter, setLikedFilter] = useState(false);
    
    const [creators, setCreators] = useState<PublishedInstancesCreator[]>([]);
    const [creatorFilter, setCreatorFilter] = useState("all");
    const [creatorsError, setCreatorsError] = useState<string | null>(null);
    const [creatorSearch, setCreatorSearch] = useState("");
    const [isCreatorListOpen, setIsCreatorListOpen] = useState(false);

    const [titleSearch, setTitleSearch] = useState("");
    const [titlePrefix, setTitlePrefix] = useState("");

    const [instanceToDelete, setInstanceToDelete] = useState<PublishedInstance | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const requestIdRef = useRef(0);

    const normalizedCreatorSearch = creatorSearch.trim().toLowerCase();
    const filteredCreators = normalizedCreatorSearch ? creators.filter((creator) => creator.creatorName.toLowerCase().includes(normalizedCreatorSearch)) : [];

    useEffect(() => {
        let cancelled = false;
        requestIdRef.current += 1;

        const loadInstances = async () => {
            setIsLoading(true);
            setError(null);
            setIsLoadingMore(false);
            setLoadMoreError(null);
            setInstances([]);
            setCursor(null);
            setHasMore(false);

            try {
                const result = await getPublishedInstances(
                    sortBy,
                    gameFilter,
                    likedFilter ? user?.uid : null,
                    creatorFilter === "all" ? null : creatorFilter,
                    titlePrefix
                );

                if (!cancelled) {
                    setInstances(result.instances);
                    setCursor(result.lastDocument);
                    setHasMore(result.hasMore);
                }
            } catch (loadError) {
                console.error("Error loading published instances:", loadError);

                if (!cancelled) {
                    setError("Could not load published instances.");
                }
            } finally {
                if (!cancelled) {
                    setIsLoading(false);
                }
            }
        };

        void loadInstances();

        return () => {
            cancelled = true;
        };
    }, [sortBy, gameFilter, likedFilter, creatorFilter, titlePrefix, user?.uid]);

    useEffect(() => {
        let cancelled = false;

        const loadCreators = async () => {
            setCreatorsError(null);

            try {
                const result = await getPublishedInstancesCreators();
                if (!cancelled) setCreators(result);
            } catch (loadError) {
                console.error("Error loading published instances creators", loadError);
                if (!cancelled) setCreatorsError("Could not load creators.");
            }
        };

        void loadCreators();
        return () => {
            cancelled = true;
        }
    }, []);

    useEffect(() => {
        const timeoutId = window.setTimeout(() => {
            setTitlePrefix(titleSearch.trim().toLowerCase());
        }, 250);

        return () => window.clearTimeout(timeoutId);
    }, [titleSearch]);

    const handleLoadMore = async () => {
        if (!cursor || !hasMore || isLoadingMore) return;

        const requestId = requestIdRef.current;
        setIsLoadingMore(true);
        setLoadMoreError(null);

        try {
            const result = await getPublishedInstances(
                sortBy,
                gameFilter,
                likedFilter ? user?.uid : null,
                creatorFilter === "all" ? null : creatorFilter,
                titlePrefix,
                cursor);

            if (requestId !== requestIdRef.current) return;

            setInstances((current) => [...current, ...result.instances]);
            setCursor(result.lastDocument)
            setHasMore(result.hasMore);
        } catch (loadError) {
            console.error("Error loading more published instances", loadError);
            setLoadMoreError("Could not load more published instances.");
        } finally {
            if (requestId === requestIdRef.current) setIsLoadingMore(false);
        }
    };

    const handleOpen = async (instance: PublishedInstance) => {
        if (openingId !== null) return;

        setOpeningId(instance.id);

        try {
            await incrementPublishedPlayCount(instance.id);
            navigate(`${getGamePath(instance.gameType)}?publication=${instance.id}`);
        } catch (openError) {
            console.error("Error opening published instance:", openError);
            setOpeningId(null);
        }
    };

    const handleConfirmDelete = async () => {
        if (!instanceToDelete || isDeleting) return;

        setIsDeleting(true);
        setDeleteError(null);

        try {
            await deletePublishedInstance(instanceToDelete.id);
            setInstances((current) => current.filter((instance) => instance.id !== instanceToDelete.id));
            setInstanceToDelete(null);

            const updatedCreators = await getPublishedInstancesCreators();
            setCreators(updatedCreators);
        } catch (error) {
            console.error("Error deleting published instance: ", error);
            setDeleteError("Could not delete this instance. Please try again.");
        } finally {
            setIsDeleting(false);
        }
    };

    const handleCreatorBlur = (event: FocusEvent<HTMLDivElement>) => {
        const nextTarget = event.relatedTarget;

        if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
            setIsCreatorListOpen(false);
            setCreatorSearch(
                creatorFilter === user?.uid
                ? "My instances"
                : creatorFilter === "all"
                ? ""
                : creators.find((creator) => creator.creatorId === creatorFilter)?.creatorName ?? ""
            );
        }
    };

    const selectAllCreators = () => {
        setCreatorFilter("all");
        setCreatorSearch("");
        setIsCreatorListOpen(false);
    };

    const selectMyInstances = () => {
        const userId = user?.uid;
        if (!userId) return;

        setCreatorFilter(userId);
        setCreatorSearch("My instances");
        setIsCreatorListOpen(false);
    };

    const selectCreator = (creator: PublishedInstancesCreator) => {
        setCreatorFilter(creator.creatorId);
        setCreatorSearch(creator.creatorName);
        setIsCreatorListOpen(false);
    };

    const openDeleteDialog = (instance: PublishedInstance) => {
        setDeleteError(null);
        setInstanceToDelete(instance);
    };

    const cancelDelete = () => {
        if (isDeleting) return;

        setInstanceToDelete(null);
        setDeleteError(null);
    };

    return {
        user,
        instances,
        isLoading,
        error,
        openingId,
        sortBy,
        setSortBy,
        hasMore,
        isLoadingMore,
        loadMoreError,
        gameFilter,
        setGameFilter,
        likedFilter,
        setLikedFilter,
        creatorFilter,
        creatorSearch,
        setCreatorSearch,
        isCreatorListOpen,
        setIsCreatorListOpen,
        creatorsError,
        titleSearch,
        setTitleSearch,
        titlePrefix,
        instanceToDelete,
        isDeleting,
        deleteError,
        normalizedCreatorSearch,
        filteredCreators,
        handleLoadMore,
        handleOpen,
        handleConfirmDelete,
        handleCreatorBlur,
        selectAllCreators,
        selectMyInstances,
        selectCreator,
        openDeleteDialog,
        cancelDelete,
    }
}
