import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../auth/api';
import { useAuth } from '../auth/auth-context';
import { buttonClass, ErrorMessage, inputClass } from '../auth/AuthLayout';
import { profileApi } from './profile.api';
import type {
  BuyerProfile,
  RoleProfile,
  SupplierProfile,
} from './profile.types';

const buyerInitial: BuyerProfile = {
  businessType: '',
  industry: '',
  categoriesOfInterest: [],
  preferredFabrics: [],
  typicalOrderQuantity: 0,
  budgetMin: 0,
  budgetMax: 0,
  preferences: '',
};
const supplierInitial: SupplierProfile = {
  businessName: '',
  businessType: '',
  contactName: '',
  phone: '',
  address: { street: '', city: '', region: '', postalCode: '', country: 'India' },
  operatingHours: '09:00 AM - 05:00 PM',
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  categories: [],
  fabricsOffered: [],
  defaultMoq: 0,
  defaultMoqUnit: 'meter',
  businessInformation: '',
};
const list = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
const messageOf = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : 'Unable to save your profile. Please try again.';

const fabricCategories = ['Cotton', 'Linen', 'Polyester', 'Rayon / Viscose', 'Silk', 'Wool'];
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const timeOptions = Array.from({ length: 24 }, (_, index) => {
  const hour = index % 12 || 12;
  return `${String(hour).padStart(2, '0')}:00 ${index < 12 ? 'AM' : 'PM'}`;
});
const selectedHours = (value: string) => {
  const [opening, closing] = value.split(' - ');
  return {
    opening: timeOptions.includes(opening ?? '') ? opening! : '09:00 AM',
    closing: timeOptions.includes(closing ?? '') ? closing! : '05:00 PM',
  };
};

function useIndiaLocations(region: string, enabled: boolean) {
  const [states, setStates] = useState<{ code: string; name: string }[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  useEffect(() => {
    if (!enabled) return;
    profileApi.indiaStates().then((result) => setStates(result.states ?? [])).catch(() => setStates([]));
  }, [enabled]);
  useEffect(() => {
    const code = states.find((state) => state.name === region)?.code;
    if (!enabled || !code) { setCities([]); return; }
    profileApi.indiaCities(code).then((result) => setCities(result.cities ?? [])).catch(() => setCities([]));
  }, [enabled, region, states]);
  return { states, cities };
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = true,
}: {
  label: string;
  value: string | number;
  onChange(value: string): void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="block font-semibold">
      {label}
      <input
        className={inputClass}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
      />
    </label>
  );
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange(value: string): void }) {
  return <label className="block font-semibold">{label}<select className={inputClass} value={value} onChange={(event) => onChange(event.target.value)} required><option value="" disabled>Select {label.toLowerCase()}</option>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

function CheckboxGroup({ label, values, options, onChange }: { label: string; values: string[]; options: string[]; onChange(values: string[]): void }) {
  return <fieldset><legend className="font-semibold">{label}</legend><div className="mt-2 grid grid-cols-2 gap-3 rounded-lg border border-forest/20 p-4 sm:grid-cols-3">{options.map((option) => <label className="flex items-center gap-2" key={option}><input type="checkbox" checked={values.includes(option)} onChange={(event) => onChange(event.target.checked ? [...values, option] : values.filter((value) => value !== option))} />{option}</label>)}</div></fieldset>;
}
function StepHeader({ step }: { step: number }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-terracotta">
        Step {step + 1} of 3
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-forest/10">
        <div
          className="h-full bg-forest transition-all"
          style={{ width: `${((step + 1) / 3) * 100}%` }}
        />
      </div>
    </div>
  );
}

export function OnboardingPage() {
  const { user, markOnboardingComplete } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<RoleProfile>(
    user?.role === 'supplier' ? supplierInitial : buyerInitial,
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const supplierRegion = (profile as Partial<SupplierProfile>).address?.region ?? '';
  const locations = useIndiaLocations(supplierRegion, user?.role === 'supplier' && !loading);
  useEffect(() => {
    profileApi
      .onboarding()
      .then((result) => {
        if (result.complete) {
          markOnboardingComplete();
          navigate(`/${result.role}`, { replace: true });
          return;
        }
        setProfile(
          (current) =>
            ({ ...current, ...(result.profile ?? {}) }) as RoleProfile,
        );
      })
      .catch((caught) => setError(messageOf(caught)))
      .finally(() => setLoading(false));
  }, [markOnboardingComplete, navigate]);
  if (!user) return null;
  if (loading)
    return (
      <main className="p-8" aria-live="polite">
        Loading saved progress…
      </main>
    );
  if (user.onboardingComplete) return <Navigate to={`/${user.role}`} replace />;
  const buyer = profile as BuyerProfile;
  const supplier = profile as SupplierProfile;
  function progressPayload(): Partial<RoleProfile> {
    if (user!.role === 'buyer') {
      if (step === 0)
        return {
          businessType: buyer.businessType,
          industry: buyer.industry,
        };
      return {
        businessType: buyer.businessType,
        industry: buyer.industry,
        categoriesOfInterest: buyer.categoriesOfInterest,
        preferredFabrics: buyer.preferredFabrics,
        typicalOrderQuantity: buyer.typicalOrderQuantity,
      };
    }
    if (step === 0)
      return {
        businessName: supplier.businessName,
        businessType: supplier.businessType,
        contactName: supplier.contactName,
        phone: supplier.phone,
      };
    return {
      businessName: supplier.businessName,
      businessType: supplier.businessType,
      contactName: supplier.contactName,
      phone: supplier.phone,
      address: supplier.address,
      operatingHours: supplier.operatingHours,
      workingDays: supplier.workingDays,
    };
  }
  async function next(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await profileApi.saveProgress(progressPayload());
      setStep((value) => Math.min(value + 1, 2));
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await profileApi.complete(profile);
      markOnboardingComplete();
      navigate(`/${user!.role}`, { replace: true });
    } catch (caught) {
      const apiError = caught as ApiError;
      setError(
        apiError.fields && Object.keys(apiError.fields).length
          ? Object.entries(apiError.fields)
              .map(([field, value]) => `${field}: ${value}`)
              .join('. ')
          : messageOf(caught),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6"
    >
      <section
        className="rounded-xl border border-forest/10 bg-white p-5 shadow-sm sm:p-10"
        aria-labelledby="onboarding-title"
      >
        <StepHeader step={step} />
        <h1
          id="onboarding-title"
          className="mt-6 font-display text-3xl font-bold text-forest"
        >
          Set up your {user.role} profile
        </h1>
        <p className="mt-2 text-ink/70">
          Your progress is saved whenever you continue.
        </p>
        <form onSubmit={next} className="mt-8 space-y-5">
          <ErrorMessage message={error} />
          {user.role === 'buyer' && step === 0 && (
            <>
              <Field
                label="Business type"
                value={buyer.businessType}
                onChange={(value) =>
                  setProfile({ ...buyer, businessType: value })
                }
              />
              <Field
                label="Industry"
                value={buyer.industry}
                onChange={(value) => setProfile({ ...buyer, industry: value })}
              />
            </>
          )}
          {user.role === 'buyer' && step === 1 && (
            <>
              <Field
                label="Categories of interest (comma separated)"
                value={buyer.categoriesOfInterest.join(', ')}
                onChange={(value) =>
                  setProfile({ ...buyer, categoriesOfInterest: list(value) })
                }
              />
              <Field
                label="Preferred fabrics (comma separated)"
                value={buyer.preferredFabrics.join(', ')}
                onChange={(value) =>
                  setProfile({ ...buyer, preferredFabrics: list(value) })
                }
              />
              <Field
                label="Typical order quantity"
                type="number"
                value={buyer.typicalOrderQuantity || ''}
                onChange={(value) =>
                  setProfile({ ...buyer, typicalOrderQuantity: Number(value) })
                }
              />
            </>
          )}
          {user.role === 'buyer' && step === 2 && (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Minimum budget"
                  type="number"
                  value={buyer.budgetMin}
                  onChange={(value) =>
                    setProfile({ ...buyer, budgetMin: Number(value) })
                  }
                />
                <Field
                  label="Maximum budget"
                  type="number"
                  value={buyer.budgetMax || ''}
                  onChange={(value) =>
                    setProfile({ ...buyer, budgetMax: Number(value) })
                  }
                />
              </div>
              <Field
                label="Optional preferences"
                value={buyer.preferences}
                required={false}
                onChange={(value) =>
                  setProfile({ ...buyer, preferences: value })
                }
              />
            </>
          )}
          {user.role === 'supplier' && step === 0 && (
            <>
              <Field
                label="Business name"
                value={supplier.businessName}
                onChange={(value) =>
                  setProfile({ ...supplier, businessName: value })
                }
              />
              <Field
                label="Business type"
                value={supplier.businessType}
                onChange={(value) =>
                  setProfile({ ...supplier, businessType: value })
                }
              />
              <Field
                label="Contact name"
                value={supplier.contactName}
                onChange={(value) =>
                  setProfile({ ...supplier, contactName: value })
                }
              />
              <Field
                label="Phone"
                type="tel"
                value={supplier.phone}
                onChange={(value) => setProfile({ ...supplier, phone: value })}
              />
            </>
          )}
          {user.role === 'supplier' && step === 1 && (
            <>
              <Field
                label="Street address"
                value={supplier.address.street}
                onChange={(value) =>
                  setProfile({
                    ...supplier,
                    address: { ...supplier.address, street: value },
                  })
                }
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Postal code"
                  value={supplier.address.postalCode}
                  onChange={(value) =>
                    setProfile({
                      ...supplier,
                      address: { ...supplier.address, postalCode: value },
                    })
                  }
                />
                <SelectField
                  label="State / Union territory"
                  value={supplier.address.region}
                  options={locations.states.map((state) => ({ value: state.name, label: state.name }))}
                  onChange={(value) =>
                    setProfile({
                      ...supplier,
                      address: { ...supplier.address, region: value, city: '' },
                    })
                  }
                />
                <SelectField
                  label="City"
                  value={supplier.address.city}
                  options={locations.cities.map((city) => ({ value: city, label: city }))}
                  onChange={(value) =>
                    setProfile({
                      ...supplier,
                      address: { ...supplier.address, city: value },
                    })
                  }
                />
                <SelectField
                  label="Country"
                  value={supplier.address.country}
                  options={[{ value: 'India', label: 'India' }]}
                  onChange={(value) => setProfile({ ...supplier, address: { ...supplier.address, country: value } })}
                />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="Opening time" value={selectedHours(supplier.operatingHours).opening} options={timeOptions.map((time) => ({ value: time, label: time }))} onChange={(value) => setProfile({ ...supplier, operatingHours: `${value} - ${selectedHours(supplier.operatingHours).closing}` })} />
                <SelectField label="Closing time" value={selectedHours(supplier.operatingHours).closing} options={timeOptions.map((time) => ({ value: time, label: time }))} onChange={(value) => setProfile({ ...supplier, operatingHours: `${selectedHours(supplier.operatingHours).opening} - ${value}` })} />
              </div>
              <CheckboxGroup label="Working days" values={supplier.workingDays ?? []} options={weekdays} onChange={(workingDays) => setProfile({ ...supplier, workingDays })} />
            </>
          )}
          {user.role === 'supplier' && step === 2 && (
            <>
              <CheckboxGroup label="Categories" values={supplier.categories} options={fabricCategories} onChange={(categories) => setProfile({ ...supplier, categories })} />
              <Field
                label="Fabrics offered (comma separated)"
                value={supplier.fabricsOffered.join(', ')}
                onChange={(value) =>
                  setProfile({ ...supplier, fabricsOffered: list(value) })
                }
              />
              <div className="grid gap-5 sm:grid-cols-2"><Field label="Default minimum order quantity" type="number" value={supplier.defaultMoq || ''} onChange={(value) => setProfile({ ...supplier, defaultMoq: Number(value) })} /><SelectField label="Measurement" value={supplier.defaultMoqUnit ?? 'meter'} options={['meter', 'yard', 'kilogram', 'roll', 'piece'].map((unit) => ({ value: unit, label: `${unit[0]!.toUpperCase()}${unit.slice(1)}${unit === 'kilogram' ? ' (kg)' : ''}` }))} onChange={(defaultMoqUnit) => setProfile({ ...supplier, defaultMoqUnit })} /></div>
              <Field
                label="Optional business information"
                value={supplier.businessInformation}
                required={false}
                onChange={(value) =>
                  setProfile({ ...supplier, businessInformation: value })
                }
              />
            </>
          )}
          <div className="flex flex-col-reverse gap-3 pt-3 sm:flex-row sm:justify-between">
            {step > 0 && (
              <button
                type="button"
                className="rounded-lg border border-forest px-5 py-3 font-semibold text-forest"
                onClick={() => setStep((value) => value - 1)}
              >
                Back
              </button>
            )}
            {step < 2 ? (
              <button className={buttonClass + ' sm:w-auto'} disabled={busy}>
                {busy ? 'Saving…' : 'Save and continue'}
              </button>
            ) : (
              <button
                type="button"
                className={buttonClass + ' sm:w-auto'}
                disabled={busy}
                onClick={finish}
              >
                {busy ? 'Completing…' : 'Complete profile'}
              </button>
            )}
          </div>
        </form>
      </section>
    </main>
  );
}

export function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Partial<RoleProfile> | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const profileRegion = (profile as Partial<SupplierProfile> | null)?.address?.region ?? '';
  const locations = useIndiaLocations(profileRegion, user?.role === 'supplier');
  useEffect(() => {
    profileApi
      .me()
      .then((result) => setProfile(result.profile))
      .catch((caught) => setError(messageOf(caught)));
  }, []);
  if (!user) return null;
  const role = user.role;
  const supplierEdit: SupplierProfile = {
    ...supplierInitial,
    ...(profile as Partial<SupplierProfile> | null),
    address: { ...supplierInitial.address, ...(profile as Partial<SupplierProfile> | null)?.address },
  };
  async function save() {
    try {
      const updates: Partial<RoleProfile> = role === 'buyer'
        ? { preferences: String((profile as Partial<BuyerProfile> | null)?.preferences ?? '') }
        : {
            businessName: supplierEdit.businessName,
            businessType: supplierEdit.businessType,
            contactName: supplierEdit.contactName,
            phone: supplierEdit.phone,
            address: supplierEdit.address,
            operatingHours: supplierEdit.operatingHours,
            workingDays: supplierEdit.workingDays,
            categories: supplierEdit.categories,
            fabricsOffered: supplierEdit.fabricsOffered,
            defaultMoq: supplierEdit.defaultMoq,
            defaultMoqUnit: supplierEdit.defaultMoqUnit,
            businessInformation: supplierEdit.businessInformation,
          };
      const result = await profileApi.update(updates);
      setProfile(result.profile);
      setEditing(false);
    } catch (caught) {
      setError(messageOf(caught));
    }
  }
  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6"
    >
      <section className="rounded-xl border border-forest/10 bg-white p-6 sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-widest text-terracotta">
          {user.role} profile
        </p>
        <h1 className="mt-2 font-display text-4xl text-forest">
          Your business profile
        </h1>
        <ErrorMessage message={error} />
        {!profile ? (
          <p className="mt-8">Loading profile…</p>
        ) : (
          <>
            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              {Object.entries(profile)
                .filter(
                  ([key]) =>
                    !key.startsWith('_') &&
                    ![
                      'userId',
                      'createdAt',
                      'updatedAt',
                      '__v',
                      'completedAt',
                    ].includes(key),
                )
                .map(([key, value]) => (
                  <div key={key} className="border-b border-forest/10 pb-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-ink/60">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </dt>
                    <dd className="mt-1 break-words">
                      {typeof value === 'object'
                        ? JSON.stringify(value)
                        : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>
            {editing && user.role === 'buyer' && <div className="mt-8"><Field label="Optional preferences" value={String((profile as Partial<BuyerProfile>).preferences ?? '')} required={false} onChange={(value) => setProfile({ ...profile, preferences: value })} /></div>}
            {editing && user.role === 'supplier' && <div className="mt-8 space-y-5 border-t border-forest/10 pt-8">
              <h2 className="font-display text-2xl text-forest">Manage supplier profile</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Business name" value={supplierEdit.businessName} onChange={(businessName) => setProfile({ ...supplierEdit, businessName })} />
                <Field label="Business type" value={supplierEdit.businessType} onChange={(businessType) => setProfile({ ...supplierEdit, businessType })} />
                <Field label="Contact name" value={supplierEdit.contactName} onChange={(contactName) => setProfile({ ...supplierEdit, contactName })} />
                <Field label="Phone" type="tel" value={supplierEdit.phone} onChange={(phone) => setProfile({ ...supplierEdit, phone })} />
              </div>
              <Field label="Street address" value={supplierEdit.address.street} onChange={(street) => setProfile({ ...supplierEdit, address: { ...supplierEdit.address, street } })} />
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="State / Union territory" value={supplierEdit.address.region} options={locations.states.map((state) => ({ value: state.name, label: state.name }))} onChange={(region) => setProfile({ ...supplierEdit, address: { ...supplierEdit.address, region, city: '' } })} />
                <SelectField label="City" value={supplierEdit.address.city} options={locations.cities.map((city) => ({ value: city, label: city }))} onChange={(city) => setProfile({ ...supplierEdit, address: { ...supplierEdit.address, city } })} />
                <Field label="Postal code" value={supplierEdit.address.postalCode} onChange={(postalCode) => setProfile({ ...supplierEdit, address: { ...supplierEdit.address, postalCode } })} />
                <SelectField label="Country" value="India" options={[{ value: 'India', label: 'India' }]} onChange={() => undefined} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField label="Opening time" value={selectedHours(supplierEdit.operatingHours).opening} options={timeOptions.map((time) => ({ value: time, label: time }))} onChange={(opening) => setProfile({ ...supplierEdit, operatingHours: `${opening} - ${selectedHours(supplierEdit.operatingHours).closing}` })} />
                <SelectField label="Closing time" value={selectedHours(supplierEdit.operatingHours).closing} options={timeOptions.map((time) => ({ value: time, label: time }))} onChange={(closing) => setProfile({ ...supplierEdit, operatingHours: `${selectedHours(supplierEdit.operatingHours).opening} - ${closing}` })} />
              </div>
              <CheckboxGroup label="Working days" values={supplierEdit.workingDays} options={weekdays} onChange={(workingDays) => setProfile({ ...supplierEdit, workingDays })} />
              <Field label="Additional business information" value={supplierEdit.businessInformation} required={false} onChange={(businessInformation) => setProfile({ ...supplierEdit, businessInformation })} />
            </div>}
            <div className="mt-8 flex flex-wrap gap-3">
              {editing ? (
                <button
                  className="rounded-lg bg-forest px-5 py-3 font-semibold text-white"
                  onClick={save}
                >
                  Save profile
                </button>
              ) : (
                <button
                  className="rounded-lg bg-forest px-5 py-3 font-semibold text-white"
                  onClick={() => setEditing(true)}
                >
                  Edit profile
                </button>
              )}
              <Link
                className="rounded-lg border border-forest px-5 py-3 font-semibold text-forest"
                to={`/${user.role}`}
              >
                Back to workspace
              </Link>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
