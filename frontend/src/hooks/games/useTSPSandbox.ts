import { useCallback, useMemo, useState } from 'react';
import type { Point, TSPInstance } from '@/types/games/tsp';
import type { PublicationMetadata } from '@/types/publishedInstance';

import { useTSPAlgorithms } from './tsp/useTSPAlgorithms';
import { useTSPScenarios } from './tsp/useTSPScenarios';
import { useTSPBuilder } from './tsp/useTSPBuilder';
import { useTSPInstanceSharing } from './tsp/useTSPInstanceSharing';
import { useTSPInstancePublishing } from './tsp/useTSPInstancePublishing';

/**
 * Orchestrator hook for TSP Sandbox mode.
 * 
 * Composes four sub-hooks:
 *  - useTSPAlgorithms    → game state, algorithm execution, manual path
 *  - useTSPScenarios     → scenario generation & metadata
 *  - useTSPBuilder       → builder mode point placement
 *  - useTSPInstanceSharing → URL instance loading & sharing
 * 
 * Exposes the same public API as the original monolithic hook
 * so that TSPSandbox.tsx and TSPSandboxControls.tsx require no changes.
 */

export const useTSPSandbox = (canvasSize: { width: number, height: number }) => {
    const algorithms = useTSPAlgorithms();
    const scenarios = useTSPScenarios(canvasSize);
    const builder = useTSPBuilder();

    // --- Builder exit warning ---
    const [pendingModeSwitch, setPendingModeSwitch] = useState<'nearest' | '2opt' | 'manual' | 'builder' | null>(null);

    // --- Scenario generation (wraps scenarios + algorithms) ---

    const generateScenario = useCallback((pattern: string, count?: number) => {
        algorithms.actions.stopAlgorithm();
        algorithms.resetPaths();

        const points = scenarios.generateScenario(pattern, count);
        algorithms.setPoints(points);
    }, [algorithms, scenarios]);

    // --- Algorithm switching (validates builder state before leaving) ---

    const setAlgorithm = useCallback((algo: 'nearest' | '2opt' | 'manual' | 'builder') => {
        // If leaving builder mode with invalid point count, show warning
        if (algorithms.algorithm === 'builder' && algo !== 'builder') {
            if (!builder.isValidBuilderState(algorithms.gameState.points.length)) {
                setPendingModeSwitch(algo);
                return;
            }
        }
        algorithms.setAlgorithm(algo);
    }, [algorithms, builder]);

    const confirmModeSwitch = useCallback(() => {
        if (!pendingModeSwitch) return;
        const points = scenarios.generateFallback(scenarios.customPointCount);
        algorithms.setPoints(points);
        algorithms.setAlgorithm(pendingModeSwitch);
        setPendingModeSwitch(null);
    }, [pendingModeSwitch, algorithms, scenarios]);

    const cancelModeSwitch = useCallback(() => {
        setPendingModeSwitch(null);
    }, []);

    // --- Builder mode (wraps builder + algorithms) ---

    const addPoint = useCallback((x: number, y: number) => {
        if (algorithms.algorithm !== 'builder' || algorithms.gameState.isRunning) return;

        const newPoints = builder.addPoint(x, y, algorithms.gameState.points);
        if (newPoints) {
            algorithms.setPoints(newPoints);
        }
    }, [algorithms, builder]);

    const removePoint = useCallback((pointId: number) => {
        if (algorithms.algorithm !== "builder" || algorithms.gameState.isRunning) return;

        const points = builder.removePoint(pointId, algorithms.gameState.points);

        algorithms.resetPaths();
        algorithms.setPoints(points);
    }, [algorithms, builder]);

    // --- Instance sharing (wraps sharing + algorithms + scenarios) ---

    const handleSharedInstanceLoaded = useCallback((points: Point[], author: string) => {
            algorithms.setPoints(points);

            scenarios.setScenarioInfo({
                name: "Shared Challenge",
                description: `Created by ${author}`,
            });
        },
        [algorithms, scenarios]
    );

    const handleSharingFallback = useCallback(() => {
        const points = scenarios.generateScenario('random');
        algorithms.setPoints(points);
    }, [algorithms, scenarios]);

    const {
        isLoading: isSharedInstanceLoading,
        shareInstance: shareInstanceRaw,
    } = useTSPInstanceSharing(
        canvasSize,
        {
            onInstanceLoaded: handleSharedInstanceLoaded,
            onFallback: handleSharingFallback,
        }
    );

    const shareInstance = useCallback(
        async (authorName: string) => {
            return shareInstanceRaw({
                points: algorithms.gameState.points,
                author: authorName,
            });
        },
        [shareInstanceRaw, algorithms.gameState.points]
    );

    const handlePublishedInstanceLoaded = useCallback((instance: TSPInstance) => {
        algorithms.setPoints(instance.points);

        scenarios.setScenarioInfo({
            name: "Published Challenge",
            description: `Created by ${instance.author}`
        });
    }, [algorithms, scenarios]);

    const {
        isLoading: isPublishedInstanceLoading,
        isPublishing,
        publishInstance: publishInstanceRaw
    } = useTSPInstancePublishing({
        onInstanceLoaded: handlePublishedInstanceLoaded
    });

    const publishInstance = useCallback(
        (metadata: PublicationMetadata) => {
            return publishInstanceRaw(
                {
                    points: algorithms.gameState.points,
                    author: metadata.creatorName,
                },
                metadata
            );
        }, [publishInstanceRaw, algorithms.gameState.points]
    );

    // --- Compose the public API (same shape as the original hook) ---

    const actions = useMemo(() => ({
        generateScenario,
        runAlgorithm: algorithms.actions.runAlgorithm,
        stopAlgorithm: algorithms.actions.stopAlgorithm,
        handlePointClick: algorithms.actions.handlePointClick,
        addPoint,
        removePoint,
        submitManualPath: algorithms.actions.submitManualPath,
        clearAll: algorithms.actions.clearAll,
        setSpeed: algorithms.actions.setSpeed,
        shareInstance,
        publishInstance,
    }), [
        generateScenario,
        algorithms.actions,
        addPoint,
        removePoint,
        shareInstance,
        publishInstance,
    ]);

    return {
        gameState: algorithms.gameState,
        algorithm: algorithms.algorithm,
        setAlgorithm,
        manualPath: algorithms.manualPath,
        gameResult: algorithms.gameResult,
        scenarioInfo: scenarios.scenarioInfo,
        customPointCount: scenarios.customPointCount,
        setCustomPointCount: scenarios.setCustomPointCount,
        isLoading: isSharedInstanceLoading || isPublishedInstanceLoading,
        isPublishing,
        pendingModeSwitch,
        confirmModeSwitch,
        cancelModeSwitch,
        actions,
    };
};
