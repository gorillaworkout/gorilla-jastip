import { money } from "./shared"
import styles from "./uangkuh.module.css"

const DIGITS = "0123456789".split("")

export function RollingMoney({ value }: { value: number }) {
  const text = money(value)
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden className={styles.rolling}>
        {[...text].map((char, i) => {
          // Kunci dihitung dari kanan, supaya digit satuan tetap satuan saat angkanya memanjang
          const key = text.length - i
          if (!/\d/.test(char)) return <span key={`${key}-${char}`}>{char}</span>
          return (
            <span key={key} className={styles.digit}>
              <span className={styles.current}>{char}</span>
              <span className={styles.reel} style={{ transform: `translateY(-${Number(char) * 10}%)` }}>
                {DIGITS.map((d) => <span key={d}>{d}</span>)}
              </span>
            </span>
          )
        })}
      </span>
    </>
  )
}
