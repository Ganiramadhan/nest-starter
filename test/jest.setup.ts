// CommonJS packages such as @nestjs/throttler call require() on Nest, which is
// ESM. Jest's module runtime rejects that while Nest is still being linked, so
// load it first. Node itself does not need this.
import '@nestjs/common';
import '@nestjs/core';
