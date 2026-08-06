import { expect, test } from '@playwright/test';

const password = 'WorkflowPass123!';
async function registerAndVerify(page: import('@playwright/test').Page, email: string, role: 'buyer' | 'supplier') {
  await page.goto('/create-account');
  await page.getByLabel(role === 'buyer' ? 'Buyer' : 'Supplier').check();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByRole('button', { name: 'Verify development account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: new RegExp(`Set up your ${role} profile`, 'i') })).toBeVisible();
}
async function freshSession(page: import('@playwright/test').Page) {
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await page.reload();
}

test.describe.serial('critical full-stack workflows', () => {
  test('Supplier registers, onboards, uploads a product, and adjusts inventory', async ({ page }) => {
    await registerAndVerify(page, 'supplier-e2e@fabricflow.test', 'supplier');
    await page.getByLabel('Business name').fill('E2E Heritage Textiles');
    await page.getByLabel('Business type').fill('Manufacturer');
    await page.getByLabel('Contact name').fill('Supplier Contact');
    await page.getByLabel('Phone').fill('9000000000');
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.getByLabel('Street address').fill('10 Textile Road');
    await page.getByLabel('Postal code').fill('380001');
    await page.getByLabel('State / Union territory').selectOption({ label: 'Gujarat' });
    await page.getByLabel('City').selectOption({ label: 'Ahmedabad' });
    await expect(page.getByLabel('Country')).toHaveValue('India');
    await expect(page.getByLabel('Opening time')).toHaveValue('09:00 AM');
    await expect(page.getByLabel('Closing time')).toHaveValue('05:00 PM');
    await expect(page.getByLabel('Saturday')).toBeChecked();
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.getByLabel('Linen', { exact: true }).check();
    await page.getByLabel('Fabrics offered (comma separated)').fill('Linen');
    await page.getByLabel('Default minimum order quantity').fill('5');
    await expect(page.getByLabel('Measurement')).toHaveValue('meter');
    await page.getByRole('button', { name: 'Complete profile' }).click();
    await expect(page.getByRole('heading', { name: 'Supplier catalog dashboard' })).toBeVisible();
    await page.getByRole('link', { name: 'Add product' }).click();
    await page.getByLabel('name').fill('E2E Summer Linen');
    await page.getByLabel('category').fill('Linen');
    await page.getByLabel('fabric Type').fill('Shirting');
    await page.getByLabel('Description').fill('Breathable lightweight linen created for summer shirt production.');
    await page.getByLabel('Colors, comma separated').fill('Ivory, Sage');
    await page.getByLabel('price').fill('420');
    await page.getByLabel('moq').fill('5');
    await page.getByLabel('stock').fill('20');
    await page.getByLabel('Images').setInputFiles({ name: 'fabric.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') });
    await page.getByRole('button', { name: 'Save product' }).click();
    await expect(page.getByText('Product successfully published')).toBeVisible();
    await page.goto('/supplier/inventory');
    await page.getByRole('button', { name: 'Increase E2E Summer Linen stock' }).click();
    await expect(page.getByRole('cell', { name: '21' })).toBeVisible();
  });

  test('Buyer registers, onboards, browses, checks out, and sees the order', async ({ page }) => {
    await freshSession(page);
    await registerAndVerify(page, 'buyer-e2e@fabricflow.test', 'buyer');
    await page.getByLabel('Business type').fill('Design studio');
    await page.getByLabel('Industry').fill('Fashion');
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.getByLabel('Categories of interest (comma separated)').fill('Linen');
    await page.getByLabel('Preferred fabrics (comma separated)').fill('Linen');
    await page.getByLabel('Typical order quantity').fill('10');
    await page.getByRole('button', { name: 'Save and continue' }).click();
    await page.getByLabel('Minimum budget').fill('100');
    await page.getByLabel('Maximum budget').fill('5000');
    await page.getByRole('button', { name: 'Complete profile' }).click();
    await page.goto('/marketplace');
    await page.getByPlaceholder('Silk, cotton, canvas…').fill('E2E Summer Linen');
    await page.getByRole('link', { name: /E2E Summer Linen/ }).click();
    await page.getByRole('button', { name: 'Add to cart' }).click();
    await expect(page.getByText('E2E Summer Linen added to cart.')).toBeVisible();
    await page.goto('/cart');
    await page.getByRole('link', { name: 'Continue to checkout' }).click();
    for (const [label, value] of Object.entries({ Recipient: 'Buyer Contact', 'Address line 1': '20 Buyer Road', City: 'Ahmedabad', State: 'Gujarat', 'Postal code': '380002', Country: 'India', Phone: '9111111111' })) await page.getByLabel(label).fill(value);
    await page.getByRole('button', { name: 'Place order' }).click();
    await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
    await page.goto('/orders');
    await expect(page.getByText(/FF-/).first()).toBeVisible();
  });

  test('Supplier sees the incoming order and completes fulfillment', async ({ page }) => {
    await freshSession(page);
    await page.getByLabel('Email').fill('supplier-e2e@fabricflow.test');
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Supplier catalog dashboard' })).toBeVisible();
    await page.goto('/supplier/orders');
    await page.getByRole('link', { name: 'Fulfill' }).click();
    for (const label of ['Mark as Accepted', 'Mark as Preparing', 'Mark as Ready for dispatch', 'Mark as Completed']) {
      await page.getByRole('button', { name: label }).click();
      await expect(page.getByText('Order updated successfully')).toBeVisible();
    }
    await expect(page.getByText('Fulfillment completed. No further changes are permitted.')).toBeVisible();
  });
});
