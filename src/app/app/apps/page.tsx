import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

// Apps: the dashboard of apps loompa has built for you.
export default function Apps() {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 content-start gap-6 px-4 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6">
      <div className="grid gap-1">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Apps</h1>
        <p className="text-muted-foreground">The apps loompa has built for you. Open one to use it.</p>
      </div>
      <Empty className="border bg-card/60 backdrop-blur">
        <EmptyHeader>
          <EmptyTitle>No apps yet</EmptyTitle>
          <EmptyDescription>
            Approve an idea on the Ideas tab and, once the factory has built and tested it, it appears here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
