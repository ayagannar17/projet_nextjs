import { NextResponse } from "next/server";
import { getAdminAccess } from "@/lib/admin-access";
import connectDB from "@/lib/db";
import Complaint from "@/models/Complaint";
import PurchaseRequest from "@/models/PurchaseRequest";
import RentalRequest from "@/models/RentalRequest";
import Review from "@/models/Review";
import User from "@/models/User";
import Vehicle from "@/models/Vehicle";

export const runtime = "nodejs";

type CountBucket = { count: number }[];

type UserStatistics = {
  total: CountBucket;
  active: CountBucket;
  suspended: CountBucket;
  newLast30Days: CountBucket;
};

type VehicleStatistics = {
  total: CountBucket;
  pending: CountBucket;
  visible: CountBucket;
  hidden: CountBucket;
  newLast30Days: CountBucket;
  averageVisiblePrice: { average: number | null }[];
  topMakes: { make: string; count: number }[];
};

type ComplaintStatistics = Record<
  "received" | "in_review" | "resolved" | "total",
  CountBucket
>;

type VehicleDemand = {
  vehicleId: string;
  make: string;
  model: string;
  count: number;
};

const count = (buckets: CountBucket) => buckets[0]?.count ?? 0;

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
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const [
      userResults,
      vehicleResults,
      complaintResults,
      reviewResults,
      saleDemand,
      rentalDemand,
    ] = await Promise.all([
        User.aggregate<UserStatistics>([
          {
            $facet: {
              total: [{ $count: "count" }],
              active: [
                { $match: { status: { $ne: "suspended" } } },
                { $count: "count" },
              ],
              suspended: [
                { $match: { status: "suspended" } },
                { $count: "count" },
              ],
              newLast30Days: [
                { $match: { createdAt: { $gte: last30Days } } },
                { $count: "count" },
              ],
            },
          },
        ]).exec(),
        Vehicle.aggregate<VehicleStatistics>([
          {
            $facet: {
              total: [{ $count: "count" }],
              pending: [
                { $match: { moderationStatus: "pending" } },
                { $count: "count" },
              ],
              visible: [
                {
                  $match: {
                    moderationStatus: { $nin: ["hidden", "pending"] },
                  },
                },
                { $count: "count" },
              ],
              hidden: [
                { $match: { moderationStatus: "hidden" } },
                { $count: "count" },
              ],
              newLast30Days: [
                { $match: { createdAt: { $gte: last30Days } } },
                { $count: "count" },
              ],
              averageVisiblePrice: [
                {
                  $match: {
                    moderationStatus: { $nin: ["hidden", "pending"] },
                  },
                },
                { $group: { _id: null, average: { $avg: "$price" } } },
              ],
              topMakes: [
                {
                  $match: {
                    moderationStatus: { $nin: ["hidden", "pending"] },
                  },
                },
                { $group: { _id: "$make", count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
                { $limit: 5 },
                { $project: { _id: 0, make: "$_id", count: 1 } },
              ],
            },
          },
        ]).exec(),
        Complaint.aggregate<ComplaintStatistics>([
          {
            $facet: {
              total: [{ $count: "count" }],
              received: [
                { $match: { status: "received" } },
                { $count: "count" },
              ],
              in_review: [
                { $match: { status: "in_review" } },
                { $count: "count" },
              ],
              resolved: [
                { $match: { status: "resolved" } },
                { $count: "count" },
              ],
            },
          },
        ]).exec(),
        Review.aggregate<{ total: number; averageRating: number }>([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              averageRating: { $avg: "$rating" },
            },
          },
          { $project: { _id: 0, total: 1, averageRating: 1 } },
        ]).exec(),
        PurchaseRequest.aggregate<VehicleDemand>([
          {
            $group: {
              _id: {
                vehicleId: "$vehicleId",
                make: "$vehicleMake",
                model: "$vehicleModel",
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1, "_id.make": 1, "_id.model": 1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              vehicleId: { $toString: "$_id.vehicleId" },
              make: "$_id.make",
              model: "$_id.model",
              count: 1,
            },
          },
        ]).exec(),
        RentalRequest.aggregate<VehicleDemand>([
          {
            $group: {
              _id: {
                vehicleId: "$vehicleId",
                make: "$vehicleMake",
                model: "$vehicleModel",
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1, "_id.make": 1, "_id.model": 1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 0,
              vehicleId: { $toString: "$_id.vehicleId" },
              make: "$_id.make",
              model: "$_id.model",
              count: 1,
            },
          },
        ]).exec(),
    ]);

    const users = userResults[0];
    const vehicles = vehicleResults[0];
    const complaints = complaintResults[0];
    if (!users || !vehicles || !complaints) {
      throw new Error("Statistics aggregation returned no result.");
    }

    const reviewStats = reviewResults[0];
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      users: {
        total: count(users.total),
        active: count(users.active),
        suspended: count(users.suspended),
        newLast30Days: count(users.newLast30Days),
      },
      vehicles: {
        total: count(vehicles.total),
        pending: count(vehicles.pending),
        visible: count(vehicles.visible),
        hidden: count(vehicles.hidden),
        newLast30Days: count(vehicles.newLast30Days),
        averageVisiblePrice: vehicles.averageVisiblePrice[0]?.average ?? null,
        topMakes: vehicles.topMakes,
        topSaleRequests: saleDemand,
        topRentalRequests: rentalDemand,
      },
      complaints: {
        total: count(complaints.total),
        received: count(complaints.received),
        inReview: count(complaints.in_review),
        resolved: count(complaints.resolved),
      },
      reviews: {
        total: reviewStats?.total ?? 0,
        averageRating: reviewStats?.averageRating ?? 0,
      },
    });
  } catch (error) {
    console.error("Admin statistics fetch error:", error);
    return NextResponse.json(
      { message: "Impossible de charger les statistiques." },
      { status: 500 },
    );
  }
}
