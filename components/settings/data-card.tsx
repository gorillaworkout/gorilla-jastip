"use client"

import { useState } from "react"
import { GoogleAuthProvider, deleteUser, reauthenticateWithPopup } from "firebase/auth"
import { Download, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context"

const CONFIRM_WORD = "DELETE"
// Firebase menolak menghapus login yang lebih lama dari lima menit
const FRESH_LOGIN = 4 * 60 * 1000

export function DataCard() {
  const { user, firebaseUser, logout } = useAuth()
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState("")
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState("")
  if (!user || !firebaseUser) return null

  const download = async () => {
    setExporting(true)
    setExportError(false)
    try {
      const [{ default: writeExcelFile }, { exportSheets, loadAccount }] = await Promise.all([import("write-excel-file/browser"), import("@/lib/account-data")])
      await writeExcelFile(exportSheets(await loadAccount(user.id))).toFile(`jastipdigw-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (error) {
      console.error("Could not export:", error)
      setExportError(true)
    } finally {
      setExporting(false)
    }
  }

  const removeAccount = async (event: React.FormEvent) => {
    event.preventDefault()
    if (typed.trim().toUpperCase() !== CONFIRM_WORD) return
    setDeleting(true)
    setDeleteError("")
    try {
      // Login ulang lebih dulu: kalau dibatalkan, belum ada data yang hilang
      if (Date.now() - Date.parse(firebaseUser.metadata.lastSignInTime ?? "") > FRESH_LOGIN || !firebaseUser.metadata.lastSignInTime) {
        await reauthenticateWithPopup(firebaseUser, new GoogleAuthProvider())
      }
    } catch (error) {
      console.error("Could not confirm the login:", error)
      setDeleteError("Google login was not completed, so nothing was deleted.")
      setDeleting(false)
      return
    }
    try {
      const { deleteAccountData } = await import("@/lib/account-data")
      await deleteAccountData(user.id)
      await deleteUser(firebaseUser)
      await logout()
      window.location.replace("/")
    } catch (error) {
      console.error("Could not delete the account:", error)
      setDeleteError("The account was not fully deleted. Check your connection and try again.")
      setDeleting(false)
    }
  }

  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Your data</CardTitle>
        <CardDescription>Trips, customers, payments and Uangkuh in one Excel file. Product photos are not included.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" disabled={exporting} onClick={() => void download()}><Download className="h-4 w-4" />{exporting ? "Preparing file…" : "Download Excel file"}</Button>
          {user.role !== "admin" && <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => { setTyped(""); setDeleteError(""); setOpen(true) }}><Trash2 className="h-4 w-4" />Delete account</Button>}
        </div>
        {exportError && <p role="alert" className="text-sm text-destructive">Could not make the file. Check your connection and try again.</p>}
      </CardContent>

      <Dialog open={open} onOpenChange={(next) => !deleting && setOpen(next)}>
        <DialogContent>
          <DialogHeader className="text-left">
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>This deletes your trips, customers, payments, photos, order links and everything in Uangkuh. It can’t be undone. Download the Excel file first if you want a copy.</DialogDescription>
          </DialogHeader>
          <form onSubmit={removeAccount} className="space-y-4">
            <div>
              <Label htmlFor="confirm-delete">Type {CONFIRM_WORD} to confirm</Label>
              <Input id="confirm-delete" className="mt-1" autoComplete="off" value={typed} onChange={(event) => setTyped(event.target.value)} disabled={deleting} />
            </div>
            {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={deleting} onClick={() => setOpen(false)}>Keep my account</Button>
              <Button type="submit" variant="destructive" disabled={deleting || typed.trim().toUpperCase() !== CONFIRM_WORD}>{deleting ? "Deleting…" : "Delete account"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
