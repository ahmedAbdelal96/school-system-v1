export function StudentNameWithCode({ name, code }: { name: string; code?: string | null }) {
  return <span className="flex flex-col"><span>{name}</span>{code && <span className="text-xs font-normal text-text-muted"><bdi>{code}</bdi></span>}</span>;
}
