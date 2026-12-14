import {
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { IMAGE_MESSAGES } from '../../../catalog/constants/image-messages.constants';
import { getImageSourceError } from '../../helpers/image-source/image-source.helpers';

@ValidatorConstraint({ name: 'imageSource', async: false })
export class ImageSourceConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && getImageSourceError(value) === null;
  }

  defaultMessage(args: ValidationArguments): string {
    const value: unknown = args.value;

    return (
      (typeof value === 'string' ? getImageSourceError(value) : null) ??
      IMAGE_MESSAGES.INVALID_URL
    );
  }
}
