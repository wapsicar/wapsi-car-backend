class ApiResponse {
  static success(
    res,
    data = null,
    message = "Success",
    statusCode = 200,
    meta = null
  ) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      meta
    });
  }

  static created(
    res,
    data = null,
    message = "Created successfully",
    meta = null
  ) {
    return res.status(201).json({
      success: true,
      message,
      data,
      meta
    });
  }

  static noContent(res) {
    return res.status(204).send();
  }

  static paginated(
    res,
    data,
    {
      page,
      limit,
      total,
      totalPages
    },
    message = "Records fetched successfully"
  ) {
    return res.status(200).json({
      success: true,
      message,
      data,
      meta: {
        page,
        limit,
        total,
        total_pages: totalPages
      }
    });
  }

  static error(
    res,
    message = "Something went wrong",
    statusCode = 500,
    errorCode = "INTERNAL_SERVER_ERROR",
    errors = null
  ) {
    return res.status(statusCode).json({
      success: false,
      message,
      error_code: errorCode,
      errors
    });
  }
}

module.exports = ApiResponse;