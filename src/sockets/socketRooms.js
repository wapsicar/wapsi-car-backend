const logger = require("../config/logger");

/*
|--------------------------------------------------------------------------
| Room Name Helpers
|--------------------------------------------------------------------------
*/

const roomNames = {
  admin: () => "admins",

  adminUser: (adminId) =>
    `admin:${adminId}`,

  vendor: (vendorId) =>
    `vendor:${vendorId}`,

  driver: (driverId) =>
    `driver:${driverId}`,

  user: (userId) =>
    `user:${userId}`,

  booking: (bookingId) =>
    `booking:${bookingId}`,

  city: (cityId) =>
    `city:${cityId}`,

  vehicleType: (vehicleTypeId) =>
    `vehicle-type:${vehicleTypeId}`
};

/*
|--------------------------------------------------------------------------
| Join Room
|--------------------------------------------------------------------------
*/

const joinRoom = async (
  socket,
  room
) => {
  if (!room) return;

  await socket.join(room);

  logger.debug(
    {
      socketId: socket.id,
      room
    },
    "Socket joined room"
  );
};

/*
|--------------------------------------------------------------------------
| Leave Room
|--------------------------------------------------------------------------
*/

const leaveRoom = async (
  socket,
  room
) => {
  if (!room) return;

  await socket.leave(room);

  logger.debug(
    {
      socketId: socket.id,
      room
    },
    "Socket left room"
  );
};

/*
|--------------------------------------------------------------------------
| Register Default Rooms
|--------------------------------------------------------------------------
*/

const registerDefaultRooms = async (
  socket
) => {
  const auth = socket.auth;

  if (!auth) {
    return;
  }

  switch (auth.type) {
    case "admin":

      await joinRoom(
        socket,
        roomNames.admin()
      );

      await joinRoom(
        socket,
        roomNames.adminUser(auth.id)
      );

      break;

    case "vendor":

      await joinRoom(
        socket,
        roomNames.vendor(auth.id)
      );

      break;

    case "driver":

      await joinRoom(
        socket,
        roomNames.driver(auth.id)
      );

      break;

    case "user":

      await joinRoom(
        socket,
        roomNames.user(auth.id)
      );

      break;
  }
};

/*
|--------------------------------------------------------------------------
| Socket Events
|--------------------------------------------------------------------------
*/

module.exports = (
  io,
  socket
) => {
  registerDefaultRooms(socket);

  /*
  |--------------------------------------------------------------------------
  | Join Booking Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "booking:join",
    async (
      bookingId,
      callback
    ) => {
      try {
        const room =
          roomNames.booking(
            bookingId
          );

        await joinRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Leave Booking Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "booking:leave",
    async (
      bookingId,
      callback
    ) => {
      try {
        const room =
          roomNames.booking(
            bookingId
          );

        await leaveRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Join City Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "city:join",
    async (
      cityId,
      callback
    ) => {
      try {

        const room =
          roomNames.city(cityId);

        await joinRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Leave City Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "city:leave",
    async (
      cityId,
      callback
    ) => {
      try {

        const room =
          roomNames.city(cityId);

        await leaveRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Join Vehicle Type Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "vehicle-type:join",
    async (
      vehicleTypeId,
      callback
    ) => {
      try {

        const room =
          roomNames.vehicleType(
            vehicleTypeId
          );

        await joinRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );

  /*
  |--------------------------------------------------------------------------
  | Leave Vehicle Type Room
  |--------------------------------------------------------------------------
  */

  socket.on(
    "vehicle-type:leave",
    async (
      vehicleTypeId,
      callback
    ) => {
      try {

        const room =
          roomNames.vehicleType(
            vehicleTypeId
          );

        await leaveRoom(
          socket,
          room
        );

        callback?.({
          success: true,
          room
        });

      } catch (error) {

        callback?.({
          success: false,
          message:
            error.message
        });

      }
    }
  );
};

/*
|--------------------------------------------------------------------------
| Helper Exports
|--------------------------------------------------------------------------
*/

module.exports.roomNames =
  roomNames;

module.exports.joinRoom =
  joinRoom;

module.exports.leaveRoom =
  leaveRoom;