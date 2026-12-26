/**
 * @jest-environment node
 */

import packageJson from "../../package.json"
import { GET } from "@/app/api/version/route"

describe("GET /api/version", () => {
  it("returns 200 with the version from the single source", async () => {
    // Arrange & Act
    const response = await GET()
    const data = await response.json()

    // Assert
    expect(response.status).toBe(200)
    expect(data).toEqual({ version: packageJson.version })
  })
})
