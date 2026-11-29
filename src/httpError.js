function httpError(status, message) {
  return Object.assign(new Error(message), { status, expose: status < 500 || status === 502 });
}

module.exports = httpError;
