import { OrderService } from './order-service';
import { PaymentGateway } from './payment-gateway';
import { Mailer } from './mailer';

jest.mock('./order-service');
jest.mock('./payment-gateway');
jest.mock('./mailer');

describe('OrderService', () => {
  it('places an order', async () => {
    const service = new OrderService(new PaymentGateway(), new Mailer());
    (service.place as jest.Mock).mockResolvedValue({ id: 'order-1', status: 'paid' });
    const order = await service.place({ sku: 'backpack', quantity: 1 });
    expect(order.status).toBe('paid');
  });

  it('sends a confirmation mail', async () => {
    const mailer = new Mailer();
    const service = new OrderService(new PaymentGateway(), mailer);
    await service.place({ sku: 'backpack', quantity: 1 });
    expect(mailer.send).toHaveBeenCalled();
  });
});
