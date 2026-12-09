export function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-3">
      <h2 className="font-display text-lg font-semibold text-[#172538]">{title}</h2>
      {description && <p className="text-xs text-[#68778A] mt-0.5">{description}</p>}
    </div>
  );
}
