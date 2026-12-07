<?php

namespace App\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class StudentTestQuestionResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id'         => $this->id,
            'test_id'    => $this->test_id,
            'statement'  => $this->statement,
            'options'    => $this->options,
            'order'      => $this->order,
            'images'     => $this->images,
            'categories' => $this->categories,
            'difficulty' => $this->difficulty,
        ];
    }
}
