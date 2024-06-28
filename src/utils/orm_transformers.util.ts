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
