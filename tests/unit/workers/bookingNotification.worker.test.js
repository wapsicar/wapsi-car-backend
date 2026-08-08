jest.mock("../../../src/modules/notifications/services/notification.service", () => ({ create: jest.fn() }));
jest.mock("../../../src/queues/pushNotification.queue", () => ({ enqueuePushNotification: jest.fn() }));
const service = require("../../../src/modules/notifications/services/notification.service");
const { enqueuePushNotification } = require("../../../src/queues/pushNotification.queue");
const { buildRecipients, processBookingNotification } = require("../../../src/workers/bookingNotification.worker");

beforeEach(() => jest.clearAllMocks());

test("broadcast persists and pushes once per vendor with deterministic keys", async () => {
  service.create.mockResolvedValue({ id: 1 }); enqueuePushNotification.mockResolvedValue({ id: "push" });
  const result = await processBookingNotification({ id: "job-10", name: "broadcast-new-booking", data: { booking_id: 10, vendor_ids: [3, 4], booking: { id: 10 } } });
  expect(result).toEqual({ delivered: 2 }); expect(service.create).toHaveBeenCalledTimes(2); expect(enqueuePushNotification).toHaveBeenCalledTimes(2);
  expect(service.create).toHaveBeenCalledWith(expect.objectContaining({ recipientType: "vendor", recipientId: 3, deduplicationKey: "booking-job-job-10-vendor-3" }));
  expect(enqueuePushNotification).toHaveBeenCalledWith(expect.objectContaining({ deduplicationKey: "booking-job-job-10-vendor-4" }));
});

test("cancellation does not notify the cancelling account", () => {
  const items = buildRecipients({ name: "notify-booking-cancelled", data: { booking_id: 9, cancelled_by_type: "vendor", cancelled_by_id: 4, user_id: 2, vendor_id: 4, driver_id: 7 } });
  expect(items.map(({ recipientType }) => recipientType)).toEqual(["user", "driver"]);
});

test("unsupported booking notification jobs fail for BullMQ retry handling", async () => {
  await expect(processBookingNotification({ id: "1", name: "unknown", data: {} })).rejects.toThrow("Unsupported booking notification job");
});
