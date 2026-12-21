export function CheckoutLoading() {
  return (
    <main className="fixed inset-0 z-100 flex min-h-screen items-center justify-center overflow-y-auto bg-white">
      <div className="text-center">
        <div className="mx-auto size-7 animate-spin rounded-full border-2 border-border border-t-text-primary" />
        <p className="mt-4 text-[11px] tracking-wide text-text-secondary">
          Preparing checkout
        </p>
      </div>
    </main>
  );
}

export function CheckoutEmpty() {
  return (
    <main className="fixed inset-0 z-100 flex min-h-screen items-center justify-center overflow-y-auto bg-white px-5">
      <div className="text-center">
        <p className="font-display text-3xl text-text-primary">
          Your Bag Is Empty
        </p>
      </div>
    </main>
  );
}

export function CheckoutError({ message }: { message: string }) {
  return (
    <main className="fixed inset-0 z-100 flex min-h-screen items-center justify-center overflow-y-auto bg-white px-5">
      <div role="alert" className="max-w-md text-center">
        <h1 className="text-lg font-semibold text-text-primary">
          Unable to prepare your order
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">{message}</p>
      </div>
    </main>
  );
}
