export function Avatar({ name }: { name: string }) {
  const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("");
  const color = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 5;
  return <span aria-hidden="true" className={`avatar avatar-${color}`}>{initials}</span>;
}
