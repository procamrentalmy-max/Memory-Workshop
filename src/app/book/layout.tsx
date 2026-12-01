/** Visits are walk-in for now (Option C); the old booking steps redirect here. */
export default function BookLayout({ children }: LayoutProps<"/book">) {
  return <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6">{children}</div>;
}
