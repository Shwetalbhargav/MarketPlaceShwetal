import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
const buyer = {
  id: 'buyer-1',
  email: 'buyer@example.com',
  role: 'buyer',
  verified: true,
  accountStatus: 'active',
  onboardingComplete: false,
};
const supplier = {
  ...buyer,
  id: 'supplier-1',
  email: 'supplier@example.com',
  role: 'supplier',
};
const buyerProfile = {
  businessType: 'Studio',
  industry: 'Apparel',
  categoriesOfInterest: ['Silk'],
  preferredFabrics: ['Satin'],
  typicalOrderQuantity: 100,
  budgetMin: 10,
  budgetMax: 30,
  preferences: 'Natural dyes',
};
const supplierProfile = {
  businessName: 'Woven Mill',
  businessType: 'Manufacturer',
  contactName: 'Sam',
  phone: '+919999999999',
  address: {
    street: '1 Mill Road',
    city: 'Surat',
    region: 'Gujarat',
    postalCode: '395001',
    country: 'India',
  },
  operatingHours: '09:00 AM - 06:00 PM',
  workingDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  categories: ['Silk'],
  fabricsOffered: ['Raw silk'],
  defaultMoq: 50,
  defaultMoqUnit: 'meter',
  businessInformation: '',
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
function restore(user: typeof buyer) {
  fetchMock
    .mockImplementationOnce(() => json({ accessToken: 'token' }))
    .mockImplementationOnce(() => json({ user }));
}

describe('role onboarding', () => {
  it('resumes saved Buyer progress and redirects after completion', async () => {
    restore(buyer);
    fetchMock
      .mockImplementationOnce(() =>
        json({ role: 'buyer', complete: false, profile: buyerProfile }),
      )
      .mockImplementationOnce(() =>
        json({ role: 'buyer', complete: false, profile: buyerProfile }),
      )
      .mockImplementationOnce(() =>
        json({ role: 'buyer', complete: false, profile: buyerProfile }),
      )
      .mockImplementationOnce(() =>
        json({ role: 'buyer', complete: true, profile: buyerProfile }),
      );
    render(
      <MemoryRouter initialEntries={['/onboarding']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByDisplayValue('Studio')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findByDisplayValue('Silk')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    await user.click(screen.getByRole('button', { name: 'Complete profile' }));
    expect(
      await screen.findByRole('heading', { name: 'Buyer dashboard' }),
    ).toBeInTheDocument();
  });

  it('renders Supplier resume fields and announces completion validation', async () => {
    restore(supplier);
    fetchMock
      .mockImplementationOnce(() =>
        json({ role: 'supplier', complete: false, profile: supplierProfile }),
      )
      .mockImplementationOnce(() =>
        json({ states: [{ code: 'GJ', name: 'Gujarat' }] }),
      )
      .mockImplementationOnce(() =>
        json({ cities: ['Surat'] }),
      )
      .mockImplementationOnce(() =>
        json({ role: 'supplier', complete: false, profile: supplierProfile }),
      )
      .mockImplementationOnce(() =>
        json({ role: 'supplier', complete: false, profile: supplierProfile }),
      )
      .mockImplementationOnce(() =>
        json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Please correct the highlighted fields',
              fields: { defaultMoq: 'Must be positive' },
            },
          },
          422,
        ),
      );
    render(
      <MemoryRouter initialEntries={['/onboarding']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByDisplayValue('Woven Mill')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    expect(await screen.findByDisplayValue('1 Mill Road')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save and continue' }));
    await user.click(screen.getByRole('button', { name: 'Complete profile' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'defaultMoq: Must be positive',
    );
  });
});
