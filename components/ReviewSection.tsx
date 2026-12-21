"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { StarIcon } from "@heroicons/react/24/solid";

type VehicleReview = {
  id: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
  isMine: boolean;
};

type ReviewData = {
  averageRating: number;
  total: number;
  canReview: boolean;
  reviews: VehicleReview[];
};

function RatingStars({
  rating,
  interactive = false,
  disabled = false,
  onChange,
}: {
  rating: number;
  interactive?: boolean;
  disabled?: boolean;
  onChange?: (rating: number) => void;
}) {
  return (
    <div className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((value) =>
        interactive ? (
          <button
            key={value}
            type="button"
            onClick={() => onChange?.(value)}
            disabled={disabled}
            className="rounded p-0.5 focus:outline-none focus:ring-2 focus:ring-[#d6a64a] disabled:cursor-not-allowed"
            aria-label={`${value} étoile${value > 1 ? "s" : ""}`}
            aria-pressed={rating === value}
          >
            <StarIcon
              className={`h-7 w-7 ${
                value <= rating ? "text-[#d6a64a]" : "text-[#dce3dc]"
              }`}
              fill={value <= rating ? "currentColor" : "none"}
            />
          </button>
        ) : (
          <StarIcon
            key={value}
            aria-hidden="true"
            className={`h-4 w-4 ${
              value <= Math.round(rating)
                ? "text-[#d6a64a]"
                : "text-[#dce3dc]"
            }`}
            fill={value <= Math.round(rating) ? "currentColor" : "none"}
          />
        ),
      )}
    </div>
  );
}

export default function ReviewSection({
  vehicleId,
  isSeller,
}: {
  vehicleId: string;
  isSeller: boolean;
}) {
  const { status } = useSession();
  const [data, setData] = useState<ReviewData>({
    averageRating: 0,
    total: 0,
    canReview: false,
    reviews: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/vehicles/${vehicleId}/reviews`);
      const result: ReviewData | { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(
          !("reviews" in result) && result.message
            ? result.message
            : "Impossible de charger les avis.",
        );
      }
      if (
        !("reviews" in result) ||
        !Array.isArray(result.reviews) ||
        typeof result.canReview !== "boolean"
      ) {
        throw new Error("La réponse des avis est invalide.");
      }
      setData(result);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Impossible de charger les avis.",
      );
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  const ownReview = data.reviews.find((review) => review.isMine);

  useEffect(() => {
    if (ownReview) {
      setRating(ownReview.rating);
      setComment(ownReview.comment);
    }
  }, [ownReview]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/vehicles/${vehicleId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible d’enregistrer votre avis.");
      }

      setNotice(result.message || "Votre avis a été enregistré.");
      await loadReviews();
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Impossible d’enregistrer votre avis.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch(`/api/vehicles/${vehicleId}/reviews`, {
        method: "DELETE",
      });
      const result: { message?: string } = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Impossible de supprimer votre avis.");
      }

      setRating(5);
      setComment("");
      setNotice(result.message || "Votre avis a été supprimé.");
      await loadReviews();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Impossible de supprimer votre avis.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="avis"
      className="rounded-3xl border border-[#e7ebe7] bg-white p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#9e5e73]">
            Expériences de la communauté
          </p>
          <h2 className="mt-1 text-2xl font-semibold text-[#17231f]">
            Avis sur ce véhicule
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <RatingStars rating={data.averageRating} />
          <span className="text-sm font-semibold text-[#394740]">
            {data.total > 0
              ? data.averageRating.toLocaleString("fr-FR", {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })
              : "—"}
          </span>
          <span className="text-sm text-[#7a8780]">
            ({data.total} {data.total > 1 ? "avis" : "avis"})
          </span>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
          <button
            type="button"
            onClick={() => void loadReviews()}
            className="ml-2 font-semibold underline underline-offset-2"
          >
            Réessayer
          </button>
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-5 rounded-xl border border-[#d6e8d2] bg-[#fcf3f6] p-4 text-sm text-[#805064]"
        >
          {notice}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.8fr)]">
        <div>
          {loading ? (
            <p className="text-sm text-[#66736d]">Chargement des avis...</p>
          ) : data.reviews.length === 0 ? (
            <p className="rounded-xl bg-[#f7f8f6] p-4 text-sm text-[#66736d]">
              Aucun avis pour le moment. Votre retour peut aider les autres
              visiteurs.
            </p>
          ) : (
            <div className="space-y-4">
              {data.reviews.map((review) => (
                <article
                  key={review.id}
                  className="border-b border-[#edf0ed] pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#17231f]">
                        {review.userName}
                      </p>
                      {review.isMine && (
                        <span className="rounded-full bg-[#f7e9ef] px-2 py-0.5 text-[10px] font-medium text-[#805064]">
                          Votre avis
                        </span>
                      )}
                    </div>
                    <time
                      dateTime={review.updatedAt}
                      className="text-xs text-[#7a8780]"
                    >
                      {new Intl.DateTimeFormat("fr-FR").format(
                        new Date(review.updatedAt),
                      )}
                    </time>
                  </div>
                  <div className="mt-1">
                    <RatingStars rating={review.rating} />
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#52615a]">
                    {review.comment}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>

        <aside className="rounded-2xl bg-[#f7f8f6] p-5">
          {isSeller ? (
            <>
              <h3 className="font-semibold text-[#17231f]">
                Vous êtes le vendeur
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#66736d]">
                Pour garantir des avis utiles, le propriétaire ne peut pas
                évaluer sa propre annonce.
              </p>
            </>
          ) : status === "unauthenticated" ? (
            <>
              <h3 className="font-semibold text-[#17231f]">
                Laisser un avis
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#66736d]">
                Connectez-vous pour partager votre avis sur ce véhicule, même
                sans l’avoir acheté ou loué.
              </p>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(`/voitures/${vehicleId}#avis`)}`}
                className="mt-4 inline-flex items-center rounded-xl bg-[#965d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#754354]"
              >
                Se connecter
              </Link>
            </>
          ) : (
            <>
              <h3 className="font-semibold text-[#17231f]">
                {ownReview ? "Modifier votre avis" : "Laisser un avis"}
              </h3>
              <p className="mt-1 text-sm text-[#66736d]">
                {data.canReview
                  ? "Votre avis sera visible par tous. Une note et un commentaire (10 à 1 000 caractères)."
                  : "Le formulaire sera activé après l’acceptation de votre demande d’achat ou de location."}
              </p>
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <p className="mb-1 text-sm font-medium text-[#394740]">
                    Votre note
                  </p>
                  <RatingStars
                    rating={rating}
                    interactive
                    disabled={!data.canReview}
                    onChange={setRating}
                  />
                </div>
                <label className="block text-sm font-medium text-[#394740]">
                  Votre commentaire
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    rows={4}
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    disabled={!data.canReview}
                    className="mt-1.5 w-full resize-y rounded-xl border border-[#dce3dc] bg-white px-3.5 py-3 text-sm text-[#17231f] outline-none transition focus:border-[#9e5e73] focus:ring-2 focus:ring-[#9e5e73]/15 disabled:cursor-not-allowed disabled:bg-[#eef1ee] disabled:opacity-70"
                    placeholder="Qu’avez-vous pensé de ce véhicule ?"
                  />
                  <span className="mt-1 block text-right text-xs text-[#7a8780]">
                    {comment.length}/1 000
                  </span>
                </label>
                <button
                  type="submit"
                  disabled={saving || status === "loading" || !data.canReview}
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#965d72] px-4 text-sm font-semibold text-white transition hover:bg-[#754354] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Enregistrement..."
                    : ownReview
                      ? "Enregistrer les modifications"
                      : "Publier mon avis"}
                </button>
                {ownReview && (
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={saving || !data.canReview}
                    className="w-full rounded-xl px-4 py-2 text-sm font-medium text-[#a1463b] transition hover:bg-red-50 disabled:opacity-60"
                  >
                    Supprimer mon avis
                  </button>
                )}
              </form>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
