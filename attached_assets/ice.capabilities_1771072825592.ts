/**
 * ICE Capabilities Registry
 * Tracks what ICE can do — aggregated from all mounted systems.
 * UI queries this to decide what to show/hide.
 */

export interface Capability {
  id: string;
  systemId: string;
  name: string;
  description: string;
  enabled: boolean;
}

class ICECapabilitiesRegistry {
  private capabilities: Map<string, Capability> = new Map();

  /** Register a capability (called by systems during mount) */
  register(cap: Capability): void {
    this.capabilities.set(cap.id, cap);
  }

  /** Unregister all capabilities for a system */
  unregisterBySystem(systemId: string): void {
    for (const [id, cap] of Array.from(this.capabilities)) {
      if (cap.systemId === systemId) {
        this.capabilities.delete(id);
      }
    }
  }

  /** Check if a capability is available */
  has(capabilityId: string): boolean {
    const cap = this.capabilities.get(capabilityId);
    return cap !== undefined && cap.enabled;
  }

  /** Get all capabilities */
  getAll(): Capability[] {
    return Array.from(this.capabilities.values());
  }

  /** Get capabilities for a specific system */
  getBySystem(systemId: string): Capability[] {
    return Array.from(this.capabilities.values()).filter((c) => c.systemId === systemId);
  }

  /** Get all capability IDs */
  list(): string[] {
    return Array.from(this.capabilities.values())
      .filter((c) => c.enabled)
      .map((c) => c.id);
  }

  /** Enable/disable a capability */
  toggle(capabilityId: string, enabled: boolean): void {
    const cap = this.capabilities.get(capabilityId);
    if (cap) {
      this.capabilities.set(capabilityId, { ...cap, enabled });
    }
  }

  /** Clear all */
  clear(): void {
    this.capabilities.clear();
  }

  /** Count */
  get count(): number {
    return this.capabilities.size;
  }
}

// Singleton — owned by ICE
export const iceCapabilities = new ICECapabilitiesRegistry();
