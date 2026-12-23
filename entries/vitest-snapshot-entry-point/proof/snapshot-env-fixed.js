// The same file with the entry point that exists in this version.
import { VitestSnapshotEnvironment } from 'vitest/runtime'

class CustomSnapshotEnvironment extends VitestSnapshotEnvironment {
  getHeader() {
    return '// custom header'
  }
}

export default new CustomSnapshotEnvironment()
