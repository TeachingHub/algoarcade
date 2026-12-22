import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router";
import Button from "@/components/shared/Button";
import Layout from "@/layouts/Layout";
import Loader from "@/components/shared/Loader";
import { useAuth } from "@/context/AuthContext";
import Modal from "@/components/shared/Modal";
import { Trash2 } from "lucide-react";
import {
    getPublishedInstances,
    deletePublishedInstance,
    incrementPublishedPlayCount,
    getPublishedInstancesCreators,
    type PublishedInstancesCursor
} from "@/services/games/PublishInstanceService";
import type { PublishedGameType, PublishedInstance, PublishedInstancesSort, PublishedInstancesCreator } from "@/types/publishedInstance";
import styles from "@/styles/pages/PublishedInstances.module.css"

function getGamePath(gameType: PublishedInstance["gameType"]): string {
    return `/games/${gameType}`;
}

function formatGameType(gameType: PublishedInstance["gameType"]): string {
    return gameType.toUpperCase();
}

export default function PublishedInstancesPage() {
    const navigate = useNavigate();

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
    
    const { user } = useAuth();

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

            navigate(
                `${getGamePath(instance.gameType)}?publication=${instance.id}`
            );
        } catch (openError) {
            console.error("Error opening published instance:", openError);
            setOpeningId(null);
        }
    };

    const handelConfirmDelete = async () => {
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

    return (
        <Layout>
            <main className={styles.container}>
                <header className={styles.header}>
                    <h1 className={styles.title}>Community challenges</h1>
                    <p className={styles.subtitle}>Play challenges created by other players</p>
                </header>

                <div className={styles.filterBar}>
                    <label className={styles.filterGroup} htmlFor="published-instance-title-search">
                        Search by name
                        <input
                            id="published-instance-title-search"
                            type="search"
                            value={titleSearch}
                            onChange={(event) => setTitleSearch(event.target.value)}
                            placeholder="Start of the title"
                        />
                    </label>

                    <label className={styles.filterGroup} htmlFor="published-instance-sort">Order by
                        <select
                            id="published-instance-sort"
                            value={sortBy}
                            disabled={titlePrefix !== ""}
                            onChange={(event) => setSortBy(event.target.value as PublishedInstancesSort)}
                        >
                            <option value="newest">Most recent</option>
                            <option value="mostPlayed">Most played</option>
                            <option value="mostLiked">Most likes</option>
                        </select>
                    </label>

                    <label className={styles.filterGroup} htmlFor="published-instance-game-filter">Filter game
                        <select
                            id="published-instance-game-filter"
                            value={gameFilter}
                            onChange={(event) => setGameFilter(event.target.value as PublishedGameType | "all")}
                        >
                            <option value="all">All games</option>
                            <option value="tsp">TSP</option>
                            <option value="pathfinding">Pathfinding</option>
                            <option value="knapsack">Knapsack</option>
                            <option value="flowshop">Flowshop</option>
                        </select>
                    </label>


                    <div className={`${styles.filterGroup} ${styles.creatorFilter}`}>
                        <label htmlFor="published-instance-creator-filter">Filter creator</label>

                        <div
                            className={styles.creatorSearch}
                            onBlur={(event) => {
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
                            }}
                        >
                            <input
                                id="published-instance-creator-filter"
                                type="search"
                                autoComplete="off"
                                placeholder={creatorFilter === "all" ? "Search creators" : undefined}
                                value={creatorSearch}
                                onFocus={() => {
                                    setIsCreatorListOpen(true);
                                    if (creatorFilter !== "all") setCreatorSearch("");
                                }}
                                onChange={(event) => {
                                    setCreatorSearch(event.target.value);
                                    setIsCreatorListOpen(true);
                                }}
                            />

                            {isCreatorListOpen && (
                                <div className={styles.creatorOptions} role="listbox">
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={creatorFilter === "all"}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => {
                                            setCreatorFilter("all");
                                            setCreatorSearch("");
                                            setIsCreatorListOpen(false);
                                        }}
                                    >
                                        All creators
                                    </button>

                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={!!user && creatorFilter === user.uid}
                                        disabled={!user}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={() => {
                                            const userId = user?.uid;
                                            if (!userId) return;

                                            setCreatorFilter(userId);
                                            setCreatorSearch("My instances");
                                            setIsCreatorListOpen(false);
                                        }}
                                    >
                                        My instances
                                    </button>

                                    {filteredCreators.map((creator) => (
                                        <button
                                            key={creator.creatorId}
                                            type="button"
                                            role="option"
                                            aria-selected={creatorFilter === creator.creatorId}
                                            onMouseDown={(event) => event.preventDefault()}
                                            onClick={() => {
                                                setCreatorFilter(creator.creatorId);
                                                setCreatorSearch(creator.creatorName);
                                                setIsCreatorListOpen(false);
                                            }}
                                        >
                                            {creator.creatorName}
                                        </button>
                                    ))}

                                    {normalizedCreatorSearch && filteredCreators.length === 0 && (
                                        <p className={styles.noCreatorResults}>No matching creators.</p>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    <label className={styles.favoritesFilter}>
                        <input
                            type="checkbox"
                            checked={likedFilter}
                            onChange={(event) => setLikedFilter(event.target.checked)}
                            disabled={!user}
                        />
                        Favorites
                    </label>

                </div>

                {isLoading && <Loader fullScreen={false} />}

                {!isLoading && error && (
                    <p className={`${styles.state} ${styles.error}`}>{error}</p>
                )}

                {!isLoading && !error && instances.length === 0 && (
                    <p className={styles.state}>{titlePrefix ? `No published instances start with "${titlePrefix}".` : "No published instances yet."}</p>
                )}

                {!isLoading && !error && instances.length > 0 && (
                    <div className={styles.grid}>
                        {instances.map((instance) => (
                            <article key={instance.id} className={styles.card}>
                                <button
                                    type="button"
                                    className={styles.cardOpen}
                                    onClick={() => void handleOpen(instance)}
                                    disabled={openingId !== null}
                                >
                                    <div className={styles.cardHeader}>
                                        <span className={styles.gameBadge}>
                                            {formatGameType(instance.gameType)}
                                        </span>
                                    </div>

                                    <h2 className={styles.instanceTitle}>{instance.title}</h2>

                                    <p className={styles.creator}>
                                        Created by{" "}
                                        <span className={styles.creatorName}>
                                            {instance.creatorName}
                                        </span>
                                    </p>

                                    <div className={styles.stats}>
                                        <div className={styles.stat}>
                                            <span className={styles.statLabel}>
                                                Likes
                                            </span>
                                            <span className={styles.statValue}>
                                                {instance.likeCount}
                                            </span>
                                        </div>

                                        <div className={styles.stat}>
                                            <span className={styles.statLabel}>
                                                Played
                                            </span>
                                            <span className={styles.statValue}>
                                                {instance.playCount ?? 0}
                                            </span>
                                        </div>
                                    </div>
                                </button>

                                {user?.uid === instance.creatorId && (
                                    <button
                                        type="button"
                                        className={styles.deleteButton}
                                        aria-label={`Delete ${instance.title}`}
                                        title="Delete instance"
                                        disabled={isDeleting}
                                        onClick={() => {
                                            setDeleteError(null);
                                            setInstanceToDelete(instance);
                                        }}
                                    >
                                        <Trash2 size={18} aria-hidden="true" />
                                    </button>
                                )}
                            </article>

                            
                        ))}
                    </div>
                )}

                {!isLoading && !error && hasMore && (
                    <div className={styles.loadMoreContainer}>
                        {loadMoreError && (
                            <p className={`${styles.state} ${styles.error}`}>
                                {loadMoreError}
                            </p>
                        )}
                        <Button
                            style={["secondary"]}
                            //type="button"
                            //className={styles.loadMoreButton}
                            label={isLoadingMore ? "Loading..." : "Load more"}
                            onClick={() => void handleLoadMore()}
                            disabled={isLoadingMore}
                        />
                    </div>
                )}

                {creatorsError && (
                    <p className={`${styles.state} ${styles.error}`}>
                        {creatorsError}
                    </p>
                )}

                <Modal
                    isOpen={instanceToDelete !== null}
                    title="DELETE INSTANCE"
                    message={`Are you sure you want to delete "${instanceToDelete?.title}"? This action cannot be undone.`}
                    confirmLabel={isDeleting ? "DELETING..." : "DELETE"}
                    cancelLabel="CANCEL"
                    onConfirm={() => void handelConfirmDelete()}
                    onCancel={() => {
                        if (!isDeleting) {
                            setInstanceToDelete(null);
                            setDeleteError(null);
                        }
                    }}
                    isDestructive
                    isBusy={isDeleting}
                    error={deleteError}
                />
            </main>
        </Layout>
    );
}