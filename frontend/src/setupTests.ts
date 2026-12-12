// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect.
// (Testing Library unmounts rendered components after each test because `globals` is on.)
import '@testing-library/jest-dom/vitest'
