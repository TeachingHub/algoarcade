import type { DragEvent } from 'react';
import type { Job } from '@/types/games/flowshop';

import styles from '@/styles/components/games/flowshop/FlowshopBoard.module.css';

interface FlowshopJobProps {
    job: Job;
    position: number | null;
    selectedMode: 'algorithm' | 'random' | 'manual' | 'builder';
    onDragStart?: (event: DragEvent<HTMLDivElement>, jobId: number) => void;
    onDragOver?: (event: DragEvent<HTMLDivElement>) => void;
    onDrop?: (event: DragEvent<HTMLDivElement>, jobId: number) => void;
    onDragEnd?: () => void;
    onSelect?: () => void;
    deleteJob: () => void;
}

export default function FlowshopJob({
    job,
    position,
    selectedMode,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    onSelect,
    deleteJob
}: FlowshopJobProps) {
    const canDrag = selectedMode === 'manual' && Boolean(onDragStart);

    return (
        <div
            className={`${styles.job} ${canDrag ? styles.jobDraggable : ''} ${onSelect ? styles.jobSelectable : ''}`}
            draggable={canDrag}
            onClick={onSelect}
            onDragStart={onDragStart ? (event) => onDragStart(event, job.id) : undefined}
            onDragOver={onDragOver}
            onDrop={onDrop ? (event) => onDrop(event, job.id): undefined}
            onDragEnd={onDragEnd}
        >
            <span className={`${styles.jobPosition} ${position === null ? styles.jobPositionUnassigned : ''}`}>
                {position ?? '-'}
            </span>

            {job.icon && (
                <span className={styles.jobIcon} aria-hidden="true">
                    {job.icon}
                </span>
            )}

            <span className={styles.jobContent}>
                <span className={styles.jobName}>{job.name}</span>
            </span>

            {canDrag && (
                <span className={styles.dragHandle} aria-hidden="true">
                    ⋮⋮
                </span>
            )}

            {selectedMode === 'builder' && (
                <button
                type="button"
                className={styles.jobDelete}
                onClick={(event) => {
                    event.stopPropagation();
                    deleteJob();
                }}
                aria-label={`Delete ${job.name}`}
                >
                    🗑️
                </button>
            )}
        </div>
    );
}