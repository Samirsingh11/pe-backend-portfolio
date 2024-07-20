export class NullNumberOrmHandler {
  to(data) {
    return data;
  }
  from(data: number): number {
    if (!data) {
      return 0;
    }
    return data;
  }
}

export class NullBoolToFalseOrmHandler {
  to(data) {
    return data;
  }
  from(data: any): boolean {
    if (data == null) {
      return false;
    }
    return data;
  }
}
