import { Test, TestingModule } from '@nestjs/testing';
import { KeyVaultController } from './key_vault.controller';
import { KeyVaultService } from './key_vault.service';

describe('KeyVaultController', () => {
  let controller: KeyVaultController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [KeyVaultController],
      providers: [KeyVaultService],
    }).compile();

    controller = module.get<KeyVaultController>(KeyVaultController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
