const mockQueues = [];
const mockWorkers = [];
const mockQueueEvents = [];

jest.mock("bullmq", () => {
  const { EventEmitter } = require("events");

  class Resource extends EventEmitter {
    constructor(name, options) {
      super();
      this.name = name;
      this.opts = options;
      this.close = jest.fn().mockResolvedValue(undefined);
      this.waitUntilReady = jest.fn().mockResolvedValue(undefined);
    }
  }

  class Queue extends Resource {
    constructor(name, options) {
      super(name, options);
      mockQueues.push(this);
    }
  }

  class Worker extends Resource {
    constructor(name, processor, options) {
      super(name, options);
      this.processor = processor;
      mockWorkers.push(this);
    }
  }

  class QueueEvents extends Resource {
    constructor(name, options) {
      super(name, options);
      this.running = false;
      this.run = jest.fn(() => {
        this.running = true;
        return Promise.resolve();
      });
      mockQueueEvents.push(this);
    }
  }

  return { Queue, Worker, QueueEvents };
});

const connection = require("../../../src/queues/connection");

describe("BullMQ connection registry", () => {
  afterEach(async () => {
    await connection.closeQueues();
    mockQueues.length = 0;
    mockWorkers.length = 0;
    mockQueueEvents.length = 0;
  });

  test("builds connection options from Redis configuration", () => {
    const options = connection.getBullMqConnectionOptions();

    expect(options).toEqual(
      expect.objectContaining({
        host: expect.any(String),
        port: expect.any(Number),
        db: expect.any(Number),
        lazyConnect: true,
        maxRetriesPerRequest: null
      })
    );
    expect(options).not.toHaveProperty("keyPrefix");
  });

  test("reuses queues without connecting during registration", async () => {
    const first = connection.createQueue("test-queue");
    const second = connection.createQueue("test-queue");
    connection.createQueueEvents("test-queue");

    expect(second).toBe(first);
    expect(mockQueues).toHaveLength(0);
    expect(mockQueueEvents).toHaveLength(0);

    await first.add("test-job", {});

    expect(mockQueues).toHaveLength(1);
  });

  test("starts registered event consumers explicitly", async () => {
    connection.createQueueEvents("events-one");
    connection.createQueueEvents("events-two");

    await expect(connection.startQueueEvents()).resolves.toBe(2);

    expect(mockQueueEvents[0].waitUntilReady).toHaveBeenCalledTimes(1);
    expect(mockQueueEvents[1].waitUntilReady).toHaveBeenCalledTimes(1);
    expect(mockQueueEvents[0].run).toHaveBeenCalledTimes(1);
    expect(mockQueueEvents[1].run).toHaveBeenCalledTimes(1);
    expect(mockQueueEvents[0].opts.autorun).toBe(false);
    expect(mockQueueEvents[1].opts.autorun).toBe(false);
  });
});
