import { registerAs } from '@nestjs/config';

import { load as yamlLoad } from 'js-yaml';
// import { AppConfig } from './config-types';
import { readFileSync } from 'fs';
import { EnvironmentVariablesValidator } from './validators';
import validateConfig from 'libs/common/utils/validate-config';

export default registerAs<EnvironmentVariablesValidator>('app', () => {
  const file = readFileSync('config/default.yml', 'utf8');
  const yamlConfig = yamlLoad(file) as Record<string, unknown>;
  const result = validateConfig(yamlConfig, EnvironmentVariablesValidator);
  return result;
});
