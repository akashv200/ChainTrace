import ProductSimpleForm from "../components/forms/ProductSimpleForm";

export default function RegisterProductPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-10 text-center max-w-2xl mx-auto">
        <h1 className="text-4xl font-black text-slate-900 dark:text-white uppercase tracking-tight">Product Registry</h1>
        <p className="mt-3 text-slate-500 font-medium text-lg leading-relaxed">
          Onboard your goods to the global blockchain ledger. Provide key identity and logistics data to enable end-to-end traceability.
        </p>
      </div>
      <ProductSimpleForm />
    </main>
  );
}
