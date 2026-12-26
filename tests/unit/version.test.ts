/**
 * @jest-environment node
 */

import packageJson from "../../package.json"
import { APP_VERSION } from "@/lib/version"

describe("APP_VERSION", () => {
  it("matches the version declared in package.json", () => {
    // Arrange & Act & Assert
    expect(APP_VERSION).toBe(packageJson.version)
  })

  it("uses the Major.Minor.Patch format or an -rc.N pre-release suffix", () => {
    // Arrange & Act & Assert
    expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+(-rc\.\d+)?$/)
  })
})
