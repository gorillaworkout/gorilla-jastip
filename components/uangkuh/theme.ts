import { Saira } from "next/font/google"
import styles from "./uangkuh.module.css"

const saira = Saira({ subsets: ["latin"], axes: ["wdth"], display: "swap", variable: "--font-uangkuh" })

export const uangkuhTheme = `${saira.variable} ${styles.theme}`
