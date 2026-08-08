"use strict";
const repository = require("../repositories/vehicleDocument.repository");
const vehicleRepository = require("../repositories/vehicle.repository");
const AppError = require("../../../utils/AppError");
const assertVehicle = async (vehicleId, vendorId = null) => {
  const vehicle = vendorId ? await vehicleRepository.findVendorVehicleById({ vehicleId, vendorId }) : await vehicleRepository.findById(vehicleId);
  if (!vehicle) throw new AppError("Vehicle not found", 404, "VEHICLE_NOT_FOUND");
  return vehicle;
};
const getDocument = async (vehicleId, documentId, vendorId = null) => {
  await assertVehicle(vehicleId, vendorId);
  const document = await repository.findById(documentId);
  if (!document || Number(document.vehicle_id) !== Number(vehicleId)) throw new AppError("Vehicle document not found", 404, "VEHICLE_DOCUMENT_NOT_FOUND");
  return document;
};
const listDocuments = async (vehicleId, vendorId = null) => { await assertVehicle(vehicleId, vendorId); return repository.findByVehicleId(vehicleId); };
const createDocument = async (vehicleId, vendorId, data) => {
  await assertVehicle(vehicleId, vendorId);
  if (await repository.findDuplicate({ vehicleId, documentType: data.documentType })) throw new AppError("This document type already exists", 409, "VEHICLE_DOCUMENT_EXISTS");
  const id = await repository.create({ vehicleId, ...data });
  return getDocument(vehicleId, id, vendorId);
};
const updateDocument = async (vehicleId, documentId, vendorId, changes) => {
  const current = await getDocument(vehicleId, documentId, vendorId);
  if (changes.documentType && await repository.findDuplicate({ vehicleId, documentType: changes.documentType, excludeDocumentId: documentId })) {
    throw new AppError("This document type already exists", 409, "VEHICLE_DOCUMENT_EXISTS");
  }
  await repository.update(documentId, changes);
  if (current.verification_status === "verified") await vehicleRepository.updateStatus({ vehicleId, status: "pending" });
  return getDocument(vehicleId, documentId, vendorId);
};
const verifyDocument = async (vehicleId, documentId, status, adminId) => {
  await getDocument(vehicleId, documentId);
  await repository.verify(documentId, status, adminId);
  return getDocument(vehicleId, documentId);
};
const deleteDocument = async (vehicleId, documentId, vendorId) => { await getDocument(vehicleId, documentId, vendorId); await repository.remove(documentId); };
module.exports = { listDocuments, createDocument, updateDocument, verifyDocument, deleteDocument };
