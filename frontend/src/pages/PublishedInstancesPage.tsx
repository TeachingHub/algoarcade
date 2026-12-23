import Button from "@/components/shared/Button";
import Layout from "@/layouts/Layout";
import Loader from "@/components/shared/Loader";
import Modal from "@/components/shared/Modal";
import { Trash2 } from "lucide-react";
import type { PublishedGameType, PublishedInstance, PublishedInstancesSort } from "@/types/publishedInstance";
import styles from "@/styles/pages/PublishedInstances.module.css"
import { usePublishedInstances } from "@/hooks/usePublishedInstances";


function formatGameType(gameType: PublishedInstance["gameType"]): string {
    return gameType.toUpperCase();
}

export default function PublishedInstancesPage() {
    const {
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
    } = usePublishedInstances();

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
                            onBlur={handleCreatorBlur}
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
                                        onClick={selectAllCreators}
                                    >
                                        All creators
                                    </button>

                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={!!user && creatorFilter === user.uid}
                                        disabled={!user}
                                        onMouseDown={(event) => event.preventDefault()}
                                        onClick={selectMyInstances}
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
                                            onClick={() => selectCreator(creator)}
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
                                        onClick={() => openDeleteDialog(instance)}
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
                    onConfirm={() => void handleConfirmDelete()}
                    onCancel={cancelDelete}
                    isDestructive
                    isBusy={isDeleting}
                    error={deleteError}
                />
            </main>
        </Layout>
    );
}