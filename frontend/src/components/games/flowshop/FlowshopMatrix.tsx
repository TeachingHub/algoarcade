import type { Job } from '@/types/games/flowshop';
import { exampleMachines } from '@/utils/flowshop';
import styles from '@/styles/components/games/flowshop/FlowshopBoard.module.css';

interface FlowshopMatrixProps {
    jobs: Job[];
}

export default function FlowshopMatrix({ jobs }: FlowshopMatrixProps) {
    const machineCount = Math.max(
        0,
        ...jobs.map((job) => job.operationsTimes.length),
    );

    return (
        <section className={`${styles.jobsPanel} ${styles.matrixPanel}`}>
            <div className={styles.panelHeader}>
                <h3 className={styles.panelTitle}>Processing times</h3>
            </div>

            {jobs.length === 0 ? (
                <p className={styles.emptyState}>No jobs available</p>
            ) : (
                <div className={styles.matrixTableWrap}>
                    <table className={styles.matrixTable}>
                        <thead>
                            <tr>
                                <th scope="col">Job</th>
                                {Array.from({ length: machineCount }, (_, machine) => (
                                    <th scope="col" key={machine} title={exampleMachines[machine].name}>
                                        {exampleMachines[machine].icon}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {jobs.map((job) => (
                                <tr key={job.id}>
                                    <th scope="row" title={job.name}>
                                        {job.icon && <span>{job.icon} </span>}
                                        {/*job.name*/}
                                    </th>
                                    {Array.from({ length: machineCount }, (_, machine) => (
                                        <td key={machine}>
                                            {job.operationsTimes[machine] ?? '-'}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}