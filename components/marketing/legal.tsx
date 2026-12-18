import { Container } from "./sections";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <Container className="max-w-3xl py-14 sm:py-20">
      <p role="note" className="mb-8 rounded-lg border border-warning/50 bg-warning/10 px-4 py-3 text-sm font-medium">
        Draft — this document has not been reviewed by a lawyer and must be reviewed before Abdirahman USA is offered to customers.
      </p>
      <h1 className="text-4xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
      <div className="mt-8 space-y-6 leading-relaxed [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6">{children}</div>
    </Container>
  );
}
