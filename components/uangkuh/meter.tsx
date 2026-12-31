import styles from "./uangkuh.module.css"

export function Meter({ ratio, color }: { ratio: number; color: string }) {
  return (
    <span aria-hidden className={styles.meter}>
      <span style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%`, backgroundColor: color }} />
    </span>
  )
}
