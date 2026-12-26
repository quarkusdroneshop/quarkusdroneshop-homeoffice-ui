import * as React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import mockClient from 'src/__mocks__/apolloclient';
import { DeliveryPerformance, summarize, DeliveryRow } from './DeliveryPerformance';

const row = (lineItemId: string, delaySeconds: number, simulated: boolean): DeliveryRow => ({
  lineItemId,
  orderId: `order-${lineItemId}`,
  item: 'QDC_A101',
  deliveryOption: 'STANDARD',
  promisedDueAt: 0,
  completedAt: delaySeconds * 1000,
  delaySeconds,
  processSeconds: 'ASSEMBLY=10,INSPECTION=4',
  attempts: 1,
  simulated,
});

describe('DeliveryPerformance', () => {
  it('summarizes compliance and process averages', () => {
    const s = summarize([row('a', -5, false), row('b', 30, true), { ...row('c', 0, false), processSeconds: null }]);
    expect(s.onTimeRate).toBe(66.7);
    expect(s.late.map((r) => r.lineItemId)).toEqual(['b']);
    expect(s.processes).toContainEqual({ name: 'ASSEMBLY', average: 10, count: 2 });
    expect(summarize([]).onTimeRate).toBeNull();
  });

  it('shows rows and filters by line', async () => {
    (mockClient.query as jest.Mock).mockResolvedValue({
      data: { deliveryPerformance: [row('a', -5, false), row('b', 30, true)] },
    });
    render(<DeliveryPerformance />);
    await waitFor(() => expect(screen.getByTestId('on-time-rate').textContent).toBe('50%'));
    expect(screen.getByText('order-b')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('製造', { exact: false }), { target: { value: 'false' } });
    expect(screen.getByTestId('on-time-rate').textContent).toBe('100%');
  });
});
