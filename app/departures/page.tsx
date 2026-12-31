"use client"

import { plural } from "@/lib/plural"
import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AdminGuard } from "@/components/auth/admin-guard"
import { Sidebar } from "@/components/layout/sidebar"
import { MobileHeader } from "@/components/layout/mobile-header"
import { Plus, Edit, Trash2, Plane, Calendar, MapPin, Clock, CheckCircle, AlertCircle, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { TripsService, type DepartureTrip, type CreateTripData, type UpdateTripData } from "@/lib/trips-service"
import OsakaTripCard from "@/components/osaka-trip-card"
import { useFeaturedTripVisible } from "@/lib/osaka-trip"

const initialFormData: CreateTripData = {
  title: "",
  route: "",
  departureDate: "",
  returnDate: "",
  status: "upcoming",
  description: "",
  orderDeadline: "",
  notes: ""
}

function DeparturesContent() {
  const [trips, setTrips] = useState<DepartureTrip[]>([])
  const [loading, setLoading] = useState(true)
  const featuredTripVisible = useFeaturedTripVisible()
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [editingTrip, setEditingTrip] = useState<DepartureTrip | null>(null)
  const [formData, setFormData] = useState(initialFormData)
  const [error, setError] = useState<string | null>(null)

  // Load trips from Firebase on component mount
  useEffect(() => {
    loadTrips()
  }, [])

  const loadTrips = async () => {
    try {
      setLoading(true)
      const tripsData = await TripsService.getAllTrips()

      // Auto-update status: if returnDate < today and status is upcoming/planning -> completed
      const now = new Date()
      const updates: Promise<void>[] = []
      const normalized = tripsData.map((t) => {
        const returnAt = t.returnDate ? new Date(t.returnDate) : null
        const shouldComplete = returnAt && returnAt.getTime() < now.getTime() && (t.status === 'upcoming' || t.status === 'planning')
        if (shouldComplete && t.id) {
          updates.push(TripsService.updateTripStatus(t.id, 'completed'))
          return { ...t, status: 'completed' as const }
        }
        return t
      })

      if (updates.length > 0) {
        // Fire-and-forget updates, but await to keep local state consistent
        await Promise.allSettled(updates)
      }

      setTrips(normalized)
    } catch (error) {
      console.error("Error loading trips:", error)
      setError("Could not load trips")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTrip = async () => {
    if (!formData.title || !formData.route || !formData.departureDate || !formData.returnDate) {
      setError("Fill in all required fields")
      return
    }
    if (formData.returnDate < formData.departureDate) {
      setError("The return date cannot be before the departure date")
      return
    }

    try {
      setError(null)
      await TripsService.createTrip(formData)
      setIsCreateModalOpen(false)
      setFormData(initialFormData)
      await loadTrips() // Reload trips from Firebase
    } catch (err) {
      console.error("Error creating trip:", err)
      setError("Could not create the trip")
    }
  }

  const handleEditTrip = async () => {
    if (!editingTrip) return

    if (!formData.title || !formData.route || !formData.departureDate || !formData.returnDate) {
      setError("Fill in all required fields")
      return
    }
    if (formData.returnDate < formData.departureDate) {
      setError("The return date cannot be before the departure date")
      return
    }

    try {
      setError(null)
      const updateData: UpdateTripData = {
        title: formData.title,
        route: formData.route,
        departureDate: formData.departureDate,
        returnDate: formData.returnDate,
        status: formData.status,
        description: formData.description,
        orderDeadline: formData.orderDeadline,
        notes: formData.notes
      }
      
      await TripsService.updateTrip(editingTrip.id!, updateData)
      setIsEditModalOpen(false)
      setEditingTrip(null)
      setFormData(initialFormData)
      await loadTrips() // Reload trips from Firebase
    } catch (err) {
      console.error("Error updating trip:", err)
      setError("Could not update the trip")
    }
  }

  const handleDeleteTrip = async (tripId: string) => {
    if (!confirm("Delete this trip?")) {
      return
    }

    try {
      await TripsService.deleteTrip(tripId)
      await loadTrips() // Reload trips from Firebase
    } catch (err) {
      console.error("Error deleting trip:", err)
      setError("Could not delete the trip")
    }
  }

  const openEditModal = (trip: DepartureTrip) => {
    setEditingTrip(trip)
    setFormData({
      title: trip.title,
      route: trip.route,
      departureDate: trip.departureDate,
      returnDate: trip.returnDate,
      status: trip.status,
      description: trip.description,
      orderDeadline: trip.orderDeadline || "",
      notes: trip.notes || ""
    })
    setIsEditModalOpen(true)
  }

  const getStatusInfo = (status: DepartureTrip['status']) => {
    switch (status) {
      case 'upcoming':
        return { label: 'Upcoming', color: 'bg-green-100 text-green-800', icon: Clock }
      case 'completed':
        return { label: 'Completed', color: 'bg-blue-100 text-blue-800', icon: CheckCircle }
      case 'planning':
        return { label: 'Planning', color: 'bg-yellow-100 text-yellow-800', icon: AlertCircle }
      case 'cancelled':
        return { label: 'Cancelled', color: 'bg-red-100 text-red-800', icon: X }
      default:
        return { label: 'Unknown', color: 'bg-gray-100 text-gray-800', icon: AlertCircle }
    }
  }

  const calculateDuration = (departureDate: string, returnDate: string) => {
    if (!departureDate || !returnDate) return "TBD"
    
    const start = new Date(departureDate)
    const end = new Date(returnDate)
    const diffTime = Math.abs(end.getTime() - start.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    return `${plural(diffDays, "day")}`
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return "TBD"
    return new Date(dateString).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
  }

  return (
    <div className="flex min-h-[100dvh] bg-background">
      <Sidebar />
      <main className="flex-1 min-w-0 overflow-auto">
        <MobileHeader title="Departures" />
        
        <div className="max-w-7xl mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 md:py-6 space-y-4 sm:space-y-6">
          <div className="flex flex-col gap-3 sm:gap-4">
            <div>
              <h1 className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold text-foreground font-serif">Departures</h1>
              <p className="text-muted-foreground text-xs sm:text-sm md:text-base">Manage your departure schedule and trips</p>
            </div>
            {featuredTripVisible && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4">
                <p className="text-sm font-semibold text-foreground">Featured trip shown on the homepage</p>
                <p className="mt-1 text-sm text-muted-foreground">The Osaka trip below is fixed on the homepage and on this page. It is not in the Firestore list below, so add it with the Add trip button if you want to manage it from the database.</p>
                <div className="mt-4">
                  <OsakaTripCard variant="light" />
                </div>
              </div>
            )}
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto mobile-button">
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                  <span className="text-xs sm:text-sm">Add trip</span>
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[600px] w-[95vw] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add a new trip</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="title">Trip title *</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        placeholder="Example: Jakarta → Tokyo"
                      />
                    </div>
                    <div>
                      <Label htmlFor="route">Route *</Label>
                      <Input
                        id="route"
                        value={formData.route}
                        onChange={(e) => setFormData({ ...formData, route: e.target.value })}
                        placeholder="Example: Indonesia → Japan"
                      />
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="departureDate">Departure date *</Label>
                      <Input
                        id="departureDate"
                        type="date"
                        value={formData.departureDate}
                        onChange={(e) => setFormData({ ...formData, departureDate: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="returnDate">Return date *</Label>
                      <Input
                        id="returnDate"
                        type="date"
                        value={formData.returnDate}
                        onChange={(e) => setFormData({ ...formData, returnDate: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="status">Status</Label>
                    <Select value={formData.status} onValueChange={(value: DepartureTrip['status']) => setFormData({ ...formData, status: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="upcoming">Upcoming</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                        <SelectItem value="planning">Planning</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="description">Trip description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="A short description of this trip"
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label htmlFor="orderDeadline">Order deadline (optional)</Label>
                    <Input
                      id="orderDeadline"
                      type="date"
                      value={formData.orderDeadline}
                      onChange={(e) => setFormData({ ...formData, orderDeadline: e.target.value })}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      When customers must order for items to be brought on this trip
                    </p>
                  </div>

                  <div>
                    <Label htmlFor="notes">Additional notes</Label>
                    <Textarea
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Additional notes or important information"
                      rows={2}
                    />
                  </div>

                  {error && (
                    <Alert variant="destructive">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2 pt-4">
                    <Button onClick={handleCreateTrip} className="flex-1">
                      Add trip
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => setIsCreateModalOpen(false)}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* Trip Cards */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {Array.from({ length: 3 }).map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6 space-y-4">
                    <div className="space-y-2">
                      <div className="h-6 bg-muted rounded w-3/4" />
                      <div className="h-4 bg-muted rounded w-1/2" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-4 bg-muted rounded w-full" />
                      <div className="h-4 bg-muted rounded w-2/3" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {trips.map((trip) => {
                const statusInfo = getStatusInfo(trip.status)
                const StatusIcon = statusInfo.icon
                
                return (
                  <Card key={trip.id} className="hover:shadow-md transition-shadow">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <CardTitle className="text-lg">{trip.title}</CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-1">
                            <MapPin className="h-4 w-4" />
                            {trip.route}
                          </CardDescription>
                        </div>
                        <Badge className={statusInfo.color}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {statusInfo.label}
                        </Badge>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <p className="text-muted-foreground">Departs</p>
                          <p className="font-medium">{formatDate(trip.departureDate)}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Returns</p>
                          <p className="font-medium">{formatDate(trip.returnDate)}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Duration:</span>
                        <span className="font-medium">{calculateDuration(trip.departureDate, trip.returnDate)}</span>
                      </div>

                      {trip.description && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {trip.description}
                        </p>
                      )}

                      {trip.orderDeadline && (
                        <div className="flex items-center gap-2 text-sm">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Order deadline:</span>
                          <span className="font-medium text-orange-600">{formatDate(trip.orderDeadline)}</span>
                        </div>
                      )}

                      {trip.notes && (
                        <div className="text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                          <span className="font-medium">Notes:</span> {trip.notes}
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-3 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(trip)}
                          className="flex-1"
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Edit
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => trip.id && handleDeleteTrip(trip.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}

          {trips.length === 0 && !loading && (
            <Card>
              <CardContent className="text-center py-12">
                <Plane className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No trips yet</h3>
                <p className="text-muted-foreground mb-4">
                  Start by adding your first trip
                </p>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add your first trip
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Edit Trip Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="sm:max-w-[600px] w-[95vw] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit trip</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-title">Trip title *</Label>
                <Input
                  id="edit-title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Example: Jakarta → Tokyo"
                />
              </div>
              <div>
                <Label htmlFor="edit-route">Route *</Label>
                <Input
                  id="edit-route"
                  value={formData.route}
                  onChange={(e) => setFormData({ ...formData, route: e.target.value })}
                  placeholder="Example: Indonesia → Japan"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="edit-departureDate">Departure date *</Label>
                <Input
                  id="edit-departureDate"
                  type="date"
                  value={formData.departureDate}
                  onChange={(e) => setFormData({ ...formData, departureDate: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit-returnDate">Return date *</Label>
                <Input
                  id="edit-returnDate"
                  type="date"
                  value={formData.returnDate}
                  onChange={(e) => setFormData({ ...formData, returnDate: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="edit-status">Status</Label>
              <Select value={formData.status} onValueChange={(value: DepartureTrip['status']) => setFormData({ ...formData, status: value })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upcoming">Upcoming</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="planning">Planning</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="edit-description">Trip description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="A short description of this trip"
                rows={3}
              />
            </div>

            <div>
              <Label htmlFor="edit-orderDeadline">Order deadline (optional)</Label>
              <Input
                id="edit-orderDeadline"
                type="date"
                value={formData.orderDeadline}
                onChange={(e) => setFormData({ ...formData, orderDeadline: e.target.value })}
              />
            </div>

            <div>
              <Label htmlFor="edit-notes">Additional notes</Label>
              <Textarea
                id="edit-notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Additional notes or important information"
                rows={2}
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-4">
              <Button onClick={handleEditTrip} className="flex-1">
                Update trip
              </Button>
              <Button 
                variant="outline" 
                onClick={() => setIsEditModalOpen(false)}
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function Departures() {
  return (
    <AdminGuard>
      <DeparturesContent />
    </AdminGuard>
  )
}
