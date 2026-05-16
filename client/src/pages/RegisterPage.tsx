import { type ComponentType, type ReactNode, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BriefcaseBusiness,
  Building2,
  FileBadge2,
  Globe2,
  Lock,
  Mail,
  MapPinned,
  Phone,
  ShieldCheck,
  Upload,
  UserCircle2,
  UserPlus
} from "lucide-react";

import Button from "../components/common/Button";
import Card from "../components/common/Card";
import { api, type OnboardingSubmissionPayload } from "../services/api";
import { useToast } from "../components/common/Toast";
import { cn } from "../lib/utils";

const businessDomains = [
  { value: "agriculture", label: "Agriculture" },
  { value: "pharmaceutical", label: "Pharmaceutical" },
  { value: "food", label: "Food Safety" },
  { value: "ecommerce", label: "E-commerce" },
  { value: "warehouse", label: "Warehouse IoT" }
];

type RegistrationMode = "starter" | "company_rep";

type DocumentManifest = {
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
};

const inputClassName =
  "w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400";

const textareaClassName =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 transition focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-400";

function sanitizeTextInput(value: string) {
  return value.replace(/\d/g, "");
}

function sanitizePhoneInput(value: string) {
  return value.replace(/\D/g, "").slice(0, 10);
}

function isValidTextName(value: string) {
  return value.trim().length >= 2 && !/\d/.test(value);
}

function isValidPhoneNumber(value: string) {
  return /^\d{10}$/.test(value);
}

const initialStarterForm = {
  applicantName: "",
  applicantEmail: "",
  password: "",
  confirmPassword: "",
  applicantPhone: "",
  companyName: "",
  domain: "agriculture",
  website: "",
  country: "",
  state: "",
  city: "",
  addressLine1: "",
  postalCode: "",
  businessSummary: ""
};

const initialCompanyRepForm = {
  applicantName: "",
  applicantEmail: "",
  password: "",
  confirmPassword: "",
  applicantPhone: "",
  companyName: "",
  legalName: "",
  domain: "agriculture",
  role: "Producer",
  website: "",
  country: "",
  state: "",
  city: "",
  addressLine1: "",
  postalCode: "",
  registrationNumber: "",
  taxId: "",
  businessSummary: ""
};

function toDocumentManifest(files: FileList | null): DocumentManifest[] {
  if (!files) return [];
  return Array.from(files)
    .slice(0, 5)
    .map((file) => ({
      name: file.name,
      type: file.type || "application/octet-stream",
      size: file.size,
      uploadedAt: new Date().toISOString()
    }));
}

function FieldShell({
  label,
  icon: Icon,
  children
}: {
  label: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</label>
      <div className="relative mt-1">
        <Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        {children}
      </div>
    </div>
  );
}

function DocumentUploader({
  documents,
  onSelect,
  helperText
}: {
  documents: DocumentManifest[];
  onSelect: (files: FileList | null) => void;
  helperText: string;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-slate-300 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950/50">
      <div className="flex items-start gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-brand-blue shadow-sm dark:bg-slate-900">
          <Upload className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Upload authenticity documents</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{helperText}</p>
        </div>
      </div>

      <label className="mt-4 flex cursor-pointer items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 transition hover:border-brand-blue hover:text-brand-blue dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
        <input
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
          className="hidden"
          onChange={(event) => onSelect(event.target.files)}
        />
        Choose files
      </label>

      {documents.length > 0 ? (
        <div className="mt-4 space-y-2">
          {documents.map((document) => (
            <div key={`${document.name}-${document.uploadedAt}`} className="rounded-2xl bg-white px-4 py-3 text-sm dark:bg-slate-900">
              <p className="font-medium text-slate-900 dark:text-slate-100">{document.name}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {document.type} · {Math.max(1, Math.round(document.size / 1024))} KB
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function RegisterPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  const [mode, setMode] = useState<RegistrationMode>("starter");
  const [starterForm, setStarterForm] = useState(initialStarterForm);
  const [companyRepForm, setCompanyRepForm] = useState(initialCompanyRepForm);
  const [starterDocuments, setStarterDocuments] = useState<DocumentManifest[]>([]);
  const [companyDocuments, setCompanyDocuments] = useState<DocumentManifest[]>([]);
  const [loading, setLoading] = useState(false);



  const selectedDocuments = useMemo(
    () => (mode === "starter" ? starterDocuments : companyDocuments),
    [companyDocuments, mode, starterDocuments]
  );

  function handleModeChange(nextMode: RegistrationMode) {
    setMode(nextMode);
  }

  function resetCurrentForm() {
    if (mode === "starter") {
      setStarterForm(initialStarterForm);
      setStarterDocuments([]);
      return;
    }

    setCompanyRepForm(initialCompanyRepForm);
    setCompanyDocuments([]);
  }

  function validatePasswords(password: string, confirmPassword: string) {
    if (password !== confirmPassword) {
      toast("Passwords do not match.", "error");
      return false;
    }
    return true;
  }

  function validateIdentityFields(values: Array<{ label: string; value: string; required?: boolean }>) {
    for (const field of values) {
      if (!field.value.trim()) {
        if (field.required === false) continue;
        toast(`${field.label} is required.`, "error");
        return false;
      }

      if (!isValidTextName(field.value)) {
        toast(`${field.label} should contain letters only and no numbers.`, "error");
        return false;
      }
    }
    return true;
  }

  function validatePhoneField(value: string) {
    if (!isValidPhoneNumber(value)) {
      toast("Phone number must be exactly 10 digits.", "error");
      return false;
    }
    return true;
  }

  async function submitApplication(payload: OnboardingSubmissionPayload) {
    setLoading(true);
    try {
      await api.submitRegistrationRequest(payload);
      const auth = await api.login(payload.applicantEmail, payload.password);
      localStorage.setItem("accessToken", auth.accessToken);
      localStorage.setItem("refreshToken", auth.refreshToken);
      toast("Registration submitted. Your account is now waiting for admin approval.", "success");
      navigate("/access-status");
    } catch (error: any) {
      if (error.issues && error.issues.fieldErrors) {
        const firstField = Object.keys(error.issues.fieldErrors)[0];
        const message = error.issues.fieldErrors[firstField][0];
        toast(`${firstField}: ${message}`, "error");
      } else {
        toast(error.message || "Registration failed", "error");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleStarterSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!validatePasswords(starterForm.password, starterForm.confirmPassword)) return;
    if (!validateIdentityFields([
      { label: "Starter Name", value: starterForm.applicantName },
      { label: "Business Name", value: starterForm.companyName }
    ])) return;
    if (!validatePhoneField(starterForm.applicantPhone)) return;

    await submitApplication({
      applicantType: "starter",
      applicantName: starterForm.applicantName,
      applicantEmail: starterForm.applicantEmail,
      password: starterForm.password,
      applicantPhone: starterForm.applicantPhone,
      companyName: starterForm.companyName,
      domain: starterForm.domain,
      website: starterForm.website,
      country: starterForm.country,
      state: starterForm.state,
      city: starterForm.city,
      addressLine1: starterForm.addressLine1,
      postalCode: starterForm.postalCode,
      businessSummary: starterForm.businessSummary,
      documents: starterDocuments
    });
  }

  async function handleCompanyRepSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!validatePasswords(companyRepForm.password, companyRepForm.confirmPassword)) return;
    if (!validateIdentityFields([
      { label: "Representative Name", value: companyRepForm.applicantName },
      { label: "Company Name", value: companyRepForm.companyName },
      { label: "Legal Name", value: companyRepForm.legalName, required: false }
    ])) return;
    if (!validatePhoneField(companyRepForm.applicantPhone)) return;

    await submitApplication({
      applicantType: "company_rep",
      applicantName: companyRepForm.applicantName,
      applicantEmail: companyRepForm.applicantEmail,
      password: companyRepForm.password,
      applicantPhone: companyRepForm.applicantPhone,
      companyName: companyRepForm.companyName,
      legalName: companyRepForm.legalName,
      domain: companyRepForm.domain,
      role: companyRepForm.role,
      website: companyRepForm.website,
      country: companyRepForm.country,
      state: companyRepForm.state,
      city: companyRepForm.city,
      addressLine1: companyRepForm.addressLine1,
      postalCode: companyRepForm.postalCode,
      registrationNumber: companyRepForm.registrationNumber,
      taxId: companyRepForm.taxId,
      businessSummary: companyRepForm.businessSummary,
      documents: companyDocuments
    });
  }

  return (
    <div ref={containerRef} className="mx-auto flex min-h-[calc(100vh-64px)] max-w-7xl items-center px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-2xl">


        <Card className="auth-card w-full border-none p-8 ring-1 ring-slate-200 dark:ring-slate-800">
          <div className="mb-8">
            <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient text-white shadow-glow">
              <UserPlus className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Business Access Registration</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Select the right path, fill the required details, and upload supporting documents for admin review.
            </p>
          </div>

          <div className="mb-8 grid gap-4 md:grid-cols-2">
            {[
              {
                key: "starter" as const,
                title: "Starter",
                description: "For individuals launching a new business and looking to assemble supply-chain partners.",
                icon: BriefcaseBusiness,
                activeClasses: "border-emerald-500 bg-emerald-500/5 shadow-2xl shadow-emerald-500/10"
              },
              {
                key: "company_rep" as const,
                title: "Company Rep",
                description: "For representatives submitting an existing company to join the partner ecosystem.",
                icon: Building2,
                activeClasses: "border-brand-blue bg-brand-blue/5 shadow-2xl shadow-brand-blue/10"
              }
            ].map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => handleModeChange(option.key)}
                className={cn(
                  "role-option rounded-3xl border-2 p-5 text-left transition-all duration-300",
                  mode === option.key
                    ? option.activeClasses
                    : "border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-950/30"
                )}
              >
                <div
                  className={cn(
                    "mb-4 grid h-10 w-10 place-items-center rounded-2xl transition-colors",
                    mode === option.key ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 text-slate-400 dark:bg-slate-800"
                  )}
                >
                  <option.icon size={20} />
                </div>
                <p className="font-bold text-slate-900 dark:text-slate-100">{option.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{option.description}</p>
              </button>
            ))}
          </div>

          {mode === "starter" ? (
            <form id="starter-form" name="starter-form" onSubmit={handleStarterSubmit} className="space-y-6">
              <div className="grid gap-5 md:grid-cols-2">
                <FieldShell label="Starter Name" icon={UserCircle2}>
                  <input
                    name="applicantName"
                    required
                    pattern="[A-Za-z\\s.'-]+"
                    title="Name must contain letters only"
                    className={inputClassName}
                    placeholder="Aarav Menon"
                    value={starterForm.applicantName}
                    onChange={(e) => setStarterForm((current) => ({ ...current, applicantName: sanitizeTextInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Email" icon={Mail}>
                  <input
                    name="applicantEmail"
                    type="email"
                    required
                    className={inputClassName}
                    placeholder="starter@business.com"
                    value={starterForm.applicantEmail}
                    onChange={(e) => setStarterForm((current) => ({ ...current, applicantEmail: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Phone" icon={Phone}>
                  <input
                    name="applicantPhone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    title="Phone number must be exactly 10 digits"
                    required
                    className={inputClassName}
                    placeholder="9876543210"
                    value={starterForm.applicantPhone}
                    onChange={(e) => setStarterForm((current) => ({ ...current, applicantPhone: sanitizePhoneInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Business Name" icon={Building2}>
                  <input
                    name="companyName"
                    required
                    pattern="[A-Za-z\\s.'-]+"
                    title="Business name must contain letters only"
                    className={inputClassName}
                    placeholder="Kerala Fresh Link"
                    value={starterForm.companyName}
                    onChange={(e) => setStarterForm((current) => ({ ...current, companyName: sanitizeTextInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Password" icon={Lock}>
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={8}
                    className={inputClassName}
                    placeholder="Minimum 8 characters"
                    value={starterForm.password}
                    onChange={(e) => setStarterForm((current) => ({ ...current, password: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Confirm Password" icon={Lock}>
                  <input
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={8}
                    className={inputClassName}
                    placeholder="Repeat password"
                    value={starterForm.confirmPassword}
                    onChange={(e) => setStarterForm((current) => ({ ...current, confirmPassword: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Target Domain" icon={Globe2}>
                  <select
                    className={cn(inputClassName, "appearance-none")}
                    value={starterForm.domain}
                    onChange={(e) => setStarterForm((current) => ({ ...current, domain: e.target.value }))}
                  >
                    {businessDomains.map((domain) => (
                      <option key={domain.value} value={domain.value}>
                        {domain.label}
                      </option>
                    ))}
                  </select>
                </FieldShell>
                <FieldShell label="Website (optional)" icon={Globe2}>
                  <input
                    className={inputClassName}
                    placeholder="https://yourbusiness.com"
                    value={starterForm.website}
                    onChange={(e) => setStarterForm((current) => ({ ...current, website: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Country" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="India"
                    value={starterForm.country}
                    onChange={(e) => setStarterForm((current) => ({ ...current, country: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="State" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="Kerala"
                    value={starterForm.state}
                    onChange={(e) => setStarterForm((current) => ({ ...current, state: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="City" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="Kochi"
                    value={starterForm.city}
                    onChange={(e) => setStarterForm((current) => ({ ...current, city: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Postal Code" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="682001"
                    value={starterForm.postalCode}
                    onChange={(e) => setStarterForm((current) => ({ ...current, postalCode: e.target.value }))}
                  />
                </FieldShell>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">Address</label>
                <textarea
                  rows={3}
                  className={cn(textareaClassName, "mt-1")}
                  placeholder="Office or correspondence address"
                  value={starterForm.addressLine1}
                  onChange={(e) => setStarterForm((current) => ({ ...current, addressLine1: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">Business Summary</label>
                <textarea
                  rows={4}
                  className={cn(textareaClassName, "mt-1")}
                  placeholder="Describe your business model, target supply chain role, and why you should be approved."
                  value={starterForm.businessSummary}
                  onChange={(e) => setStarterForm((current) => ({ ...current, businessSummary: e.target.value }))}
                />
              </div>

              <DocumentUploader
                documents={starterDocuments}
                onSelect={(files) => setStarterDocuments(toDocumentManifest(files))}
                helperText="Upload ID proof, business plan, license drafts, or any authenticity documents needed for admin verification."
              />

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/20 dark:text-emerald-300">
                Until a super-admin approves this request, your account will stay on the approval-status page and business modules will remain locked.
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Starter Request"}
                </Button>
                <Button type="button" variant="secondary" className="flex-1" onClick={resetCurrentForm} disabled={loading}>
                  Reset Form
                </Button>
              </div>
            </form>
          ) : (
            <form id="company-rep-form" name="company-rep-form" onSubmit={handleCompanyRepSubmit} className="space-y-6">
              <div className="grid gap-5 md:grid-cols-2">
                <FieldShell label="Representative Name" icon={UserCircle2}>
                  <input
                    name="applicantName"
                    required
                    pattern="[A-Za-z\\s.'-]+"
                    title="Company name must contain letters only"
                    className={inputClassName}
                    placeholder="Nikhil Joseph"
                    value={companyRepForm.applicantName}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, applicantName: sanitizeTextInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Representative Email" icon={Mail}>
                  <input
                    name="applicantEmail"
                    type="email"
                    required
                    className={inputClassName}
                    placeholder="rep@company.com"
                    value={companyRepForm.applicantEmail}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, applicantEmail: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Representative Phone" icon={Phone}>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="[0-9]{10}"
                    title="Phone number must be exactly 10 digits"
                    className={inputClassName}
                    placeholder="9988776655"
                    value={companyRepForm.applicantPhone}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, applicantPhone: sanitizePhoneInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Company Name" icon={Building2}>
                  <input
                    required
                    pattern="[A-Za-z\\s.'-]+"
                    title="Company name must contain letters only"
                    className={inputClassName}
                    placeholder="Malabar Agro Exports"
                    value={companyRepForm.companyName}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, companyName: sanitizeTextInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Legal Name" icon={Building2}>
                  <input
                    className={inputClassName}
                    pattern="[A-Za-z\\s.'-]+"
                    title="Legal name must contain letters only"
                    placeholder="Malabar Agro Exports Pvt Ltd"
                    value={companyRepForm.legalName}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, legalName: sanitizeTextInput(e.target.value) }))}
                  />
                </FieldShell>
                <FieldShell label="Domain" icon={Globe2}>
                  <select
                    className={cn(inputClassName, "appearance-none")}
                    value={companyRepForm.domain}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, domain: e.target.value }))}
                  >
                    {businessDomains.map((domain) => (
                      <option key={domain.value} value={domain.value}>
                        {domain.label}
                      </option>
                    ))}
                  </select>
                </FieldShell>
                <FieldShell label="Operating Lane" icon={BriefcaseBusiness}>
                  <select
                    className={cn(inputClassName, "appearance-none")}
                    value={companyRepForm.role}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, role: e.target.value }))}
                  >
                    <option value="Producer">Producer</option>
                    <option value="Distributor">Distributor</option>
                    <option value="Retailer">Retailer</option>
                  </select>
                </FieldShell>
                <FieldShell label="Password" icon={Lock}>
                  <input
                    type="password"
                    required
                    minLength={8}
                    className={inputClassName}
                    placeholder="Minimum 8 characters"
                    value={companyRepForm.password}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, password: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Confirm Password" icon={Lock}>
                  <input
                    type="password"
                    required
                    minLength={8}
                    className={inputClassName}
                    placeholder="Repeat password"
                    value={companyRepForm.confirmPassword}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, confirmPassword: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Registration Number" icon={FileBadge2}>
                  <input
                    className={inputClassName}
                    placeholder="CIN / license / business registration"
                    value={companyRepForm.registrationNumber}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, registrationNumber: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Tax / GST ID" icon={FileBadge2}>
                  <input
                    className={inputClassName}
                    placeholder="GSTIN / tax identifier"
                    value={companyRepForm.taxId}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, taxId: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Website" icon={Globe2}>
                  <input
                    className={inputClassName}
                    placeholder="https://company.com"
                    value={companyRepForm.website}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, website: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Country" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="India"
                    value={companyRepForm.country}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, country: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="State" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="Kerala"
                    value={companyRepForm.state}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, state: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="City" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="Thrissur"
                    value={companyRepForm.city}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, city: e.target.value }))}
                  />
                </FieldShell>
                <FieldShell label="Postal Code" icon={MapPinned}>
                  <input
                    className={inputClassName}
                    placeholder="680001"
                    value={companyRepForm.postalCode}
                    onChange={(e) => setCompanyRepForm((current) => ({ ...current, postalCode: e.target.value }))}
                  />
                </FieldShell>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">Company Address</label>
                <textarea
                  rows={3}
                  className={cn(textareaClassName, "mt-1")}
                  placeholder="Registered office or company address"
                  value={companyRepForm.addressLine1}
                  onChange={(e) => setCompanyRepForm((current) => ({ ...current, addressLine1: e.target.value }))}
                />
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">Company Details</label>
                <textarea
                  rows={4}
                  className={cn(textareaClassName, "mt-1")}
                  placeholder="Describe the company, certifications, product lines, and why it should be accepted into the ecosystem."
                  value={companyRepForm.businessSummary}
                  onChange={(e) => setCompanyRepForm((current) => ({ ...current, businessSummary: e.target.value }))}
                />
              </div>

              <DocumentUploader
                documents={companyDocuments}
                onSelect={(files) => setCompanyDocuments(toDocumentManifest(files))}
                helperText="Upload company registration certificates, compliance documents, tax registration, and authenticity proofs."
              />

              <div className="rounded-2xl border border-brand-blue/20 bg-brand-blue/5 p-4 text-sm text-brand-blue">
                Company representatives stay locked out of ecosystem tools until a super-admin verifies the business and approves the request.
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button type="submit" className="flex-1" disabled={loading}>
                  {loading ? "Submitting..." : "Submit Company Rep Request"}
                </Button>
                <Button type="button" variant="secondary" className="flex-1" onClick={resetCurrentForm} disabled={loading}>
                  Reset Form
                </Button>
              </div>
            </form>
          )}

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
            Selected files in this form: <span className="font-semibold text-slate-900 dark:text-slate-100">{selectedDocuments.length}</span>
          </div>
        </Card>
      </div>
    </div>
  );
}
