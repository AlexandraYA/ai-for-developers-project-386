import { defineConfig } from 'orval'

export default defineConfig({
  booking: {
    input: '../contract/tsp-output/@typespec/openapi3/openapi.yaml',
    output: {
      target: './src/api/generated.ts',
      client: 'fetch',
      mode: 'single',
      override: {
        header: false,
      },
    },
  },
})
