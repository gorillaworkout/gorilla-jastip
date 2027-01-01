import { useEffect } from "react"
import { uangkuhTheme } from "./theme"

// Notifikasi dan menu samping di HP dirender di luar halaman, jadi temanya dipasang di body
export function useBodyTheme() {
  useEffect(() => {
    const classes = uangkuhTheme.split(" ")
    document.body.classList.add(...classes)
    return () => document.body.classList.remove(...classes)
  }, [])
}
