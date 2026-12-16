export const dynamic = "force-dynamic";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-sand-100 px-4 py-8 md:py-12">
      {children}
    </main>
  );
}
