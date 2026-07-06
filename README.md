# POSTER MAIL SERVER

This is a backend application built with NestJS, a progressive Node.js framework for building efficient, reliable and scalable server-side applications.

## Features

- **User Authentication:** Secure user registration, login, and email verification using JWT.
- **Domain Management:** Functionality for managing domains, including creation, update, and purchase.
- **Domain Drafts:** Support for creating and managing domain drafts.
- **GoDaddy Integration:** Integration with GoDaddy for domain-related services.
- **IP Address Management:** Management of IP addresses.
- **Email Service:** Email sending functionality for user registration and other notifications.
- **OAuth:** Google OAuth strategy for user authentication.
- **Stripe Integration:** Stripe integration for payments.
- **Admin Panel:** Admin functionalities for user and domain management.

## Technologies Used

- **NestJS:** A progressive Node.js framework.
- **MongoDB:** A NoSQL database for storing application data.
- **JWT:** JSON Web Tokens for secure authentication.
- **Passport:** Authentication middleware for Node.js.
- **GoDaddy API:** Integration with the GoDaddy API for domain services.
- **Stripe API:** Integration with the Stripe API for payments.
- **Swagger:** API documentation using Swagger.

## Installation

1.  Clone the repository:

    ```bash
    git clone <repository-url>
    ```

2.  Install dependencies:

    ```bash
    npm install
    ```

3.  Configure the application:

    Create a `config/default.yml` file with the necessary configuration settings.

## Running the Applications

This is a monorepo with three separate applications. You can run them individually or all together.

### Client Application (Port 8083)

Main API server for client-facing operations.

```bash
# Development mode
npm run start:client:dev

# Debug mode
npm run start:client:debug

# Production mode
npm run start:client:prod
```

### Worker Application (Port 8085)

RabbitMQ consumer for async payment and webhook processing.

```bash
# Development mode
npm run start:worker:dev

# Debug mode
npm run start:worker:debug

# Production mode
npm run start:worker:prod
```

### REST API Application (Port 8088)

REST API server.

```bash
# Development mode
npm run start:rest:dev

# Debug mode
npm run start:rest:debug

# Production mode
npm run start:rest:prod
```

### Infrastructure

Start RabbitMQ (required for worker app):

```bash
npm run rabbitmq
```

### Building for Production

Build all applications:

```bash
npm run build
```

## Development Commands

### Code Quality

```bash
# Run linter with auto-fix
npm run lint

# Format code
npm run format
```

### Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:cov

# Debug tests
npm run test:debug

# E2E tests
npm run test:e2e
```

### Database

```bash
# Seed database
npm run seed
```

## API Documentation

The API documentation is available at `/api/docs` when the application is running.

## Contributing

Contributions are welcome! Please read the contributing guidelines before submitting a pull request.

## License

[MIT](LICENSE)
