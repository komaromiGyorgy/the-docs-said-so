// Written as the page says: extend the default from `vitest/snapshot`.
import { VitestSnapshotEnvironment } from 'vitest/snapshot'

class CustomSnapshotEnvironment extends VitestSnapshotEnvironment {
  getHeader() {
    return '// custom header'
  }
}

export default new CustomSnapshotEnvironment()
