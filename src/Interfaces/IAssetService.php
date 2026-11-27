<?php

namespace App\Interfaces;

use App\Dto\Asset\AssetUpdateRequestDto;
use App\Dto\Asset\AssetTextUpdateDto;
use App\Entity\Asset;
use Symfony\Component\HttpFoundation\File\UploadedFile;

interface IAssetService
{
    /**
     * Retrieves all assets for a given project and user.
     *
     * @param string $projectId The project's UUID.
     * @param string $userUuid The user's UUID.
     * @return Asset[] An array of Asset entities.
     */
    public function getProjectAssets(string $projectId, string $userUuid): array;

    /**
     * Handles the upload of a new asset.
     *
     * @param string $projectId The project's UUID.
     * @param string $userUuid The user's UUID.
     * @param UploadedFile $file The uploaded file.
     * @param string $virtualPath The intended virtual path for the asset.
     * @param string $assetType The type of the asset (e.g., 'image', 'script').
     * @return Asset The newly created Asset entity.
     */
    public function uploadAsset(
        string $projectId,
        string $userUuid,
        UploadedFile $file,
        string $virtualPath,
        string $assetType
    ): Asset;

    /**
     * Retrieves an asset entity for a file download operation.
     *
     * @param string $assetId The asset's UUID.
     * @param string $userUuid The user's UUID.
     * @return Asset The Asset entity.
     */
    public function getAssetForDownload(string $assetId, string $userUuid): Asset;

    /**
     * Retrieves the content of a text-based asset.
     *
     * @param string $assetId The asset's UUID.
     * @param string $userUuid The user's UUID.
     * @return string The text content of the asset.
     */
    public function getAssetText(string $assetId, string $userUuid): string;

    /**
     * Updates the metadata of an existing asset.
     *
     * @param string $assetId The asset's UUID.
     * @param string $userUuid The user's UUID.
     * @param AssetUpdateRequestDto $dto The DTO containing the new metadata.
     * @return Asset The updated Asset entity.
     */
    public function updateAssetMetadata(string $assetId, string $userUuid, AssetUpdateRequestDto $dto): Asset;

    /**
     * Updates the text content of an existing asset.
     *
     * @param string $assetId The asset's UUID.
     * @param string $userUuid The user's UUID.
     * @param AssetTextUpdateDto $dto The DTO containing the new text content.
     * @return Asset The updated Asset entity.
     */
    public function updateAssetTextContent(string $assetId, string $userUuid, AssetTextUpdateDto $dto): Asset;

    /**
     * Deletes an asset.
     *
     * @param string $assetId The asset's UUID.
     * @param string $userUuid The user's UUID.
     */
    public function deleteAsset(string $assetId, string $userUuid): void;
}