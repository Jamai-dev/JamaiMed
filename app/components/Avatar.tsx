// A member's photo, or their initials when they have none.
// The image is served by /photos/[id], to signed-in members only.
export function Avatar({
  user,
  size,
}: {
  user: { id: number; first_name: string; last_name: string; photo_updated_at: number | null };
  size: number;
}) {
  const style = { width: size, height: size };
  if (user.photo_updated_at) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small private image from our own route
      <img
        src={`/photos/${user.id}?v=${user.photo_updated_at}`}
        alt={`Photo de ${user.first_name} ${user.last_name}`}
        style={style}
        className="shrink-0 rounded-full object-cover"
      />
    );
  }
  const initials = `${user.first_name[0] ?? ""}${user.last_name[0] ?? ""}`.toUpperCase();
  return (
    <span
      style={{ ...style, fontSize: size * 0.4 }}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-semibold text-emerald-900"
      aria-hidden
    >
      {initials}
    </span>
  );
}
