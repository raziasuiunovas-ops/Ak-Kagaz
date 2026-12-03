import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client: S3Client;
  private bucket: string;
  private endpoint: string;

  constructor(private configService: ConfigService) {
    this.endpoint = this.configService.get<string>('AWS_ENDPOINT_URL_S3') || '';
    this.bucket = this.configService.get<string>('NEON_STORAGE_BUCKET') || 'assets';

    this.logger.log(`Initializing S3 client with endpoint: ${this.endpoint}, bucket: ${this.bucket}`);

    this.s3Client = new S3Client({
      endpoint: this.endpoint,
      region: this.configService.get<string>('AWS_REGION') || 'eu-central-1',
      credentials: {
        accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID') || '',
        secretAccessKey: this.configService.get<string>('AWS_SECRET_ACCESS_KEY') || '',
      },
      forcePathStyle: true, // Needed for S3-compatible storage
    });
  }

  /**
   * Upload a file to Neon Object Storage
   * @param file Express.Multer.File
   * @param folder Optional folder path (e.g., 'store-info')
   * @returns Public URL of uploaded file
   */
  async uploadFile(file: Express.Multer.File, folder?: string): Promise<string> {
    try {
      const timestamp = Date.now();
      const sanitizedFilename = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
      const key = folder
        ? `${folder}/${timestamp}-${sanitizedFilename}`
        : `${timestamp}-${sanitizedFilename}`;

      this.logger.log(`Uploading file: ${key} to bucket: ${this.bucket}`);

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      });

      await this.s3Client.send(command);

      // Return public URL
      const url = `${this.endpoint}/${this.bucket}/${key}`;
      this.logger.log(`File uploaded successfully: ${url}`);
      return url;
    } catch (error) {
      this.logger.error('Failed to upload file to storage', error);
      throw error;
    }
  }

  /**
   * Delete a file from Neon Object Storage
   * @param fileUrl Full URL of the file to delete
   */
  async deleteFile(fileUrl: string): Promise<void> {
    try {
      // Extract key from URL
      // Example URL: https://br-frosty-math-b9mad9z5.storage.c-7.eu-central-1.aws.neon.tech/assets/store-info/123456-image.jpg
      const url = new URL(fileUrl);
      const pathParts = url.pathname.split('/');
      // Remove empty first element and bucket name
      pathParts.shift(); // Remove ''
      pathParts.shift(); // Remove bucket name
      const key = pathParts.join('/');

      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.s3Client.send(command);
    } catch (error) {
      console.error('Error deleting file from storage:', error);
      // Don't throw - file might already be deleted
    }
  }
}
