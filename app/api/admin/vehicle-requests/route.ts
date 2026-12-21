import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import { getTunisiaToday } from "@/lib/tunisia-dates";
import { getMinimumRentalYear } from "@/lib/vehicle-validation";
import PurchaseRequest from "@/models/PurchaseRequest";
import RentalRequest from "@/models/RentalRequest";
import VehicleFeedback from "@/models/VehicleFeedback";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

export async function GET() {
  const access = await getAdminAccess();
  if (!access.ok) {
    return NextResponse.json(
      {
        message:
          access.error === "unauthenticated"
            ? "Authentification requise."
            : "Accès réservé à l’administration.",
      },
      { status: access.error === "unauthenticated" ? 401 : 403 },
    );
  }

  try {
    await connectDB();
    const [purchases, rentals, feedback] = await Promise.all([
      PurchaseRequest.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      RentalRequest.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
      VehicleFeedback.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .lean(),
    ]);

    return NextResponse.json({
      purchases: purchases.map(({ _id, ...request }) => ({
        ...request,
        etat: request.etat ?? (request.status === "accepted" ? 1 : 0),
        id: _id.toString(),
        vehicleId: request.vehicleId.toString(),
      })),
      rentals: rentals.map(({ _id, ...request }) => ({
        ...request,
        etat: request.etat ?? (request.status === "confirmed" ? 1 : 0),
        id: _id.toString(),
        vehicleId: request.vehicleId.toString(),
      })),
      feedback: feedback.map(({ _id, ...item }) => ({
        ...item,
        id: _id.toString(),
        vehicleId: item.vehicleId.toString(),
      })),
    });
  } catch (error) {
    console.error("Admin vehicle request fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les demandes de véhicules." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request) {
  const access = await getAdminAccess();
  if (!access.ok) {
    return NextResponse.json(
      {
        message:
          access.error === "unauthenticated"
            ? "Authentification requise."
            : "Accès réservé à l’administration.",
      },
      { status: access.error === "unauthenticated" ? 401 : 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Le contenu de la requête est invalide." },
      { status: 400 },
    );
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { message: "La décision d’achat est invalide." },
      { status: 400 },
    );
  }

  const input = body as Record<string, unknown>;
  const id = typeof input.id === "string" ? input.id : "";
  const status = input.status;
  const undoSale = input.action === "undo_sale";
  const reacceptSale = input.action === "reaccept_sale";
  const showSoldListing = input.action === "show_sold";
  const decisionStatus =
    status === "accepted" || status === "rejected" ? status : null;
  if (
    !mongoose.isValidObjectId(id) ||
    (!undoSale && !reacceptSale && !showSoldListing && !decisionStatus)
  ) {
    return NextResponse.json(
      { message: "La demande ou la décision est invalide." },
      { status: 400 },
    );
  }

  let lockedVehicleId: mongoose.Types.ObjectId | null = null;
  let lockedRequestId: mongoose.Types.ObjectId | null = null;
  let undoVehicleId: mongoose.Types.ObjectId | null = null;
  let undoPurchaseRequestId: mongoose.Types.ObjectId | null = null;
  try {
    await connectDB();
    if (showSoldListing) {
      const acceptedRequest = await PurchaseRequest.findOne({
        _id: id,
        status: "accepted",
      });
      if (!acceptedRequest) {
        return NextResponse.json(
          { message: "Aucune vente acceptée à afficher pour cette demande." },
          { status: 404 },
        );
      }

      const vehicle = await Vehicle.findOneAndUpdate(
        {
          _id: acceptedRequest.vehicleId,
          soldByPurchaseRequestId: acceptedRequest._id,
        },
        { $set: { moderationStatus: "visible" } },
        { new: true },
      );
      if (!vehicle) {
        return NextResponse.json(
          { message: "L’annonce ne correspond pas à cette vente." },
          { status: 409 },
        );
      }

      return NextResponse.json({
        message: `L’annonce vendue ${acceptedRequest.vehicleMake} ${acceptedRequest.vehicleModel} est visible, sans nouvelles demandes.`,
        status: acceptedRequest.status,
        etat: acceptedRequest.etat,
      });
    }

    if (undoSale) {
      const acceptedRequest = await PurchaseRequest.findOne({
        _id: id,
        status: "accepted",
      });
      if (!acceptedRequest) {
        return NextResponse.json(
          { message: "Aucune vente acceptée à annuler pour cette demande." },
          { status: 404 },
        );
      }

      const restoredVehicle = await Vehicle.findOneAndUpdate(
        {
          _id: acceptedRequest.vehicleId,
          soldByPurchaseRequestId: acceptedRequest._id,
          moderationStatus: { $nin: ["pending"] },
        },
        {
          $set: { moderationStatus: "visible" },
          $unset: { soldByPurchaseRequestId: 1 },
        },
        { new: true },
      );
      if (!restoredVehicle) {
        return NextResponse.json(
          { message: "L’annonce ne peut pas être réactivée." },
          { status: 409 },
        );
      }
      undoVehicleId = restoredVehicle._id;
      undoPurchaseRequestId = acceptedRequest._id;

      const updatedRequest = await PurchaseRequest.findOneAndUpdate(
        { _id: acceptedRequest._id, status: "accepted" },
        { $set: { status: "rejected", etat: 0 } },
        { new: true, runValidators: true },
      );
      if (!updatedRequest) {
        const rollback = await Vehicle.updateOne(
          {
            _id: restoredVehicle._id,
            moderationStatus: "visible",
            soldByPurchaseRequestId: { $exists: false },
          },
          {
            $set: {
              moderationStatus: "visible",
              soldByPurchaseRequestId: acceptedRequest._id,
            },
          },
        );
        if (rollback.modifiedCount !== 1) {
          console.error("Sale reversal vehicle rollback failed.", {
            vehicleId: restoredVehicle._id.toString(),
            purchaseRequestId: acceptedRequest._id.toString(),
          });
        }
        undoVehicleId = null;
        undoPurchaseRequestId = null;
        return NextResponse.json(
          { message: "Cette vente a déjà été modifiée." },
          { status: 409 },
        );
      }

      undoVehicleId = null;
      undoPurchaseRequestId = null;
      return NextResponse.json({
        message: `Vente annulée. L’annonce ${acceptedRequest.vehicleMake} ${acceptedRequest.vehicleModel} est de nouveau en ligne.`,
        status: updatedRequest.status,
        etat: updatedRequest.etat,
      });
    }

    const expectedStatus = reacceptSale ? "rejected" : "pending";
    const purchaseRequest = await PurchaseRequest.findOne({
      _id: id,
      status: expectedStatus,
    });
    if (!purchaseRequest) {
      return NextResponse.json(
        { message: "Demande introuvable ou déjà traitée." },
        { status: 404 },
      );
    }

    if (decisionStatus === "rejected" && !reacceptSale) {
      const updatedRequest = await PurchaseRequest.findOneAndUpdate(
        { _id: purchaseRequest._id, status: "pending" },
        { $set: { status: "rejected", etat: 0 } },
        { new: true, runValidators: true },
      );
      if (!updatedRequest) {
        return NextResponse.json(
          { message: "Cette demande a déjà été traitée." },
          { status: 409 },
        );
      }
      return NextResponse.json({
        message: "La demande d’achat a été refusée.",
        status: updatedRequest.status,
      });
    }

    const today = getTunisiaToday();
    if (!today) {
      return NextResponse.json(
        { message: "Impossible de déterminer la date actuelle." },
        { status: 500 },
      );
    }

    const vehicle = await Vehicle.findOneAndUpdate(
      {
        _id: purchaseRequest.vehicleId,
        moderationStatus: { $nin: ["hidden", "pending"] },
        soldByPurchaseRequestId: { $exists: false },
        rentalReservations: {
          $not: { $elemMatch: { endDate: { $gte: today } } },
        },
        $or: [
          { listingType: { $in: ["sale", "sale_and_rent"] } },
          {
            listingType: "rent",
            year: { $lt: getMinimumRentalYear() },
          },
          { listingType: { $exists: false } },
        ],
      },
      {
        $set: {
          moderationStatus: "visible",
          soldByPurchaseRequestId: purchaseRequest._id,
        },
      },
      { new: true },
    );
    if (!vehicle) {
      const hasActiveRental = await Vehicle.exists({
        _id: purchaseRequest.vehicleId,
        rentalReservations: {
          $elemMatch: { endDate: { $gte: today } },
        },
      });
      return NextResponse.json(
        {
          message: hasActiveRental
            ? "Des locations sont déjà confirmées pour cette annonce. Attendez la fin des réservations avant de valider la vente."
            : "Cette annonce n’est plus disponible à la vente.",
        },
        { status: 409 },
      );
    }
    lockedVehicleId = vehicle._id;
    lockedRequestId = purchaseRequest._id;

    const updatedRequest = await PurchaseRequest.findOneAndUpdate(
      { _id: purchaseRequest._id, status: expectedStatus },
      { $set: { status: "accepted", etat: 1 } },
      { new: true, runValidators: true },
    );
    if (!updatedRequest) {
      await Vehicle.updateOne(
        {
          _id: purchaseRequest.vehicleId,
          soldByPurchaseRequestId: purchaseRequest._id,
        },
        {
          $set: { moderationStatus: "visible" },
          $unset: { soldByPurchaseRequestId: 1 },
        },
      );
      lockedVehicleId = null;
      lockedRequestId = null;
      return NextResponse.json(
        { message: "Cette demande a déjà été traitée." },
        { status: 409 },
      );
    }

    lockedVehicleId = null;
    lockedRequestId = null;
    await PurchaseRequest.updateMany(
      {
        vehicleId: purchaseRequest.vehicleId,
        _id: { $ne: purchaseRequest._id },
        status: "pending",
      },
      { $set: { status: "rejected", etat: 0 } },
    );
    await RentalRequest.updateMany(
      { vehicleId: purchaseRequest.vehicleId, status: "pending" },
      { $set: { status: "rejected", etat: 0 } },
    );

    return NextResponse.json({
      message:
        "Demande acceptée. L’annonce reste visible, mais les demandes sont désactivées.",
      status: updatedRequest.status,
    });
  } catch (error) {
    if (undoVehicleId && undoPurchaseRequestId) {
      try {
        const rollback = await Vehicle.updateOne(
          {
            _id: undoVehicleId,
            moderationStatus: "visible",
            soldByPurchaseRequestId: { $exists: false },
          },
          {
            $set: {
              moderationStatus: "visible",
              soldByPurchaseRequestId: undoPurchaseRequestId,
            },
          },
        );
        if (rollback.modifiedCount !== 1) {
          console.error("Sale reversal vehicle rollback failed.", {
            vehicleId: undoVehicleId.toString(),
            purchaseRequestId: undoPurchaseRequestId.toString(),
          });
        }
      } catch (rollbackError) {
        console.error("Sale reversal vehicle rollback error:", rollbackError);
      }
    }
    if (lockedVehicleId && lockedRequestId) {
      try {
        await Vehicle.updateOne(
          {
            _id: lockedVehicleId,
            soldByPurchaseRequestId: lockedRequestId,
          },
          {
            $set: { moderationStatus: "visible" },
            $unset: { soldByPurchaseRequestId: 1 },
          },
        );
      } catch (rollbackError) {
        console.error("Sold vehicle rollback error:", rollbackError);
      }
    }
    console.error("Admin purchase request decision error:", error);
    return NextResponse.json(
      { message: "Impossible de traiter la demande d’achat." },
      { status: 500 },
    );
  }
}
