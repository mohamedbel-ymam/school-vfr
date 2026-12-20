<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class InformatiqueLanguage extends Model
{
    public const EXEC_BROWSER_PREVIEW = 'browser_preview';
    public const EXEC_BROWSER_JS      = 'browser_js';
    public const EXEC_PISTON_API      = 'piston_api';
    public const EXEC_EDITOR_ONLY     = 'editor_only';

    public const EXECUTION_MODES = [
        self::EXEC_BROWSER_PREVIEW,
        self::EXEC_BROWSER_JS,
        self::EXEC_PISTON_API,
        self::EXEC_EDITOR_ONLY,
    ];

    public const EDITOR_MODES = [
        'html',
        'css',
        'python',
        'javascript',
        'cpp',
        'java',
        'sql',
        'php',
        'text',
    ];

    protected $table = 'informatique_languages';

    protected $fillable = [
        'name',
        'slug',
        'editor_mode',
        'file_extension',
        'starter_code',
        'execution_mode',
        'piston_runtime',
        'is_active',
        'order_index',
    ];

    protected $casts = [
        'is_active'   => 'boolean',
        'order_index' => 'integer',
    ];

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('order_index')->orderBy('id');
    }
}
