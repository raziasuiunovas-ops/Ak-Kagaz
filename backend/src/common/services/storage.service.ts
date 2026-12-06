import { Injectable, Logger } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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
   * Generate presigned URL for direct upload from client
   * @param folder Folder path
   * @param filename Original filename
   * @param contentType File content type
   * @returns Presigned URL and final file URL
   */
  async getPresignedUploadUrl(
    folder: string,
    filename: string,
    contentType: string,
  ): Promise<{ uploadUrl: string; fileUrl: string; key: string }> {
    try {
      const timestamp = Date.now();
      const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
      const key = `${folder}/${timestamp}-${sanitizedFilename}`;

      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        ContentType: contentType,
        ACL: 'public-read', // Make file publicly readable
      });

      // Generate presigned URL valid for 5 minutes
      const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 300 });
      const fileUrl = `${this.endpoint}/${this.bucket}/${key}`;

      this.logger.log(`Generated presigned URL for: ${key}`);

      return { uploadUrl, fileUrl, key };
    } catch (error) {
      this.logger.error('Failed to generate presigned URL', error);
      throw error;
    }
  }

  getPublicFileUrl(key: string): string {
    return `${this.endpoint}/${this.bucket}/${key}`;
  }

  async getFileMetadata(key: string): Promise<{ contentLength?: number; contentType?: string }> {
    const result = await this.s3Client.send(new HeadObjectCommand({
      Bucket: this.bucket,
      Key: key,
    }));

    return {
      contentLength: result.ContentLength,
      contentType: result.ContentType,
    };
  }

  /**
   * Generate presigned URL for reading a file
   * @param fileUrl Full URL of the file
   * @returns Presigned URL valid for 1 hour
   */
  async getPresignedReadUrl(fileUrl: string): Promise<string> {
    try {
      // Extract key from URL
      const url = new URL(fileUrl);
      const pathParts = url.pathname.split('/');
      pathParts.shift(); // Remove ''
      pathParts.shift(); // Remove bucket name
      const key = pathParts.join('/');

      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      // Generate presigned URL valid for 1 hour
      const signedUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 3600 });

      return signedUrl;
    } catch (error) {
      this.logger.error('Failed to generate presigned read URL', error);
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
